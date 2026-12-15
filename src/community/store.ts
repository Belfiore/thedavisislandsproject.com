// Node runtime only. Keep this module behind the server route boundary.
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Draft, PublicMemory, Revision, RevisionDraft, Submission } from './types'

export class StoreError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'StoreError'
  }
}

function check(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new StoreError(message, status)
}

function shape(input: unknown, fields: string[]) {
  check(
    input &&
      typeof input === 'object' &&
      !Array.isArray(input) &&
      Object.keys(input).length === fields.length &&
      fields.every((key) => Object.hasOwn(input, key)),
    'Check the form fields and try again.',
  )
}

function field(value: unknown, name: string, max: number, min = 0): string {
  check(typeof value === 'string' && !value.includes('\0'), 'Invalid ' + name + '.')
  const text = value.trim()
  check(text.length >= min && text.length <= max, 'Check the length of the ' + name + '.')
  return text
}

function citation(value: unknown, required: boolean) {
  const source = field(value, 'source link', 2048)
  if (!required && !source) return ''
  const url = URL.parse(source)
  check(
    url &&
      /^https:\/\/[^/\s]/i.test(source) &&
      !/[\s\\]/.test(source) &&
      url.protocol === 'https:' &&
      !url.username &&
      !url.password,
    'Enter an HTTPS source link.',
  )
  return url.href
}

function draftFields(input: Draft) {
  shape(input, ['placeId', 'kind', 'body', 'when', 'byline', 'source', 'consent'])
  check(input.consent === true, 'Please confirm permission to share your contribution.')
  check(input.kind === 'memory' || input.kind === 'correction', 'Choose a memory or a correction.')
  const source = citation(input.source, false)
  check(!source || input.kind === 'correction', 'Source links are for corrections only.')
  return {
    placeId: field(input.placeId, 'place', 128, 1),
    kind: input.kind,
    body: field(input.body, 'contribution', 3000, 10),
    when: field(input.when, 'time period', 60),
    byline: field(input.byline, 'byline', 60),
    source,
  }
}

function owner(value: string) {
  check(
    typeof value === 'string' && !!value.trim() && !value.includes('\0'),
    'Contributor session missing.',
    401,
  )
  return value
}

const submissionColumns =
  'id, placeId, kind, body, "when", byline, source, status, createdAt, version'
const missing = 'Contribution not found.'
const conflict = 'This record has changed. Refresh before saving.'

// A submission has one owner and an ordered log of complete versions. Only
// the latest version is eligible for display. Withdrawing removes all versions.
// The independent editorial revision log never references a resident's draft.
const schema = `
  PRAGMA busy_timeout = 1000;
  PRAGMA foreign_keys = ON;
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    ownerHash TEXT NOT NULL,
    createdAt TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS submissions_by_owner ON submissions(ownerHash);
  CREATE TABLE IF NOT EXISTS submission_versions (
    id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    version INTEGER NOT NULL CHECK (version > 0),
    placeId TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('memory','correction')),
    body TEXT NOT NULL,
    "when" TEXT NOT NULL,
    byline TEXT NOT NULL,
    source TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending','approved','declined')),
    consentedAt TEXT NOT NULL,
    recordedAt TEXT NOT NULL,
    PRIMARY KEY (id, version)
  ) STRICT;
  CREATE VIEW IF NOT EXISTS current_submissions AS
    SELECT s.ownerHash, s.createdAt, v.*
    FROM submissions s JOIN submission_versions v ON v.id = s.id
    WHERE v.version = (SELECT max(version) FROM submission_versions WHERE id = s.id);
  CREATE TABLE IF NOT EXISTS event_revisions (
    sequence INTEGER PRIMARY KEY,
    id TEXT UNIQUE NOT NULL,
    placeId TEXT NOT NULL,
    eventId TEXT NOT NULL,
    date TEXT NOT NULL,
    text TEXT NOT NULL,
    source TEXT NOT NULL,
    reason TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    previousId TEXT REFERENCES event_revisions(id),
    UNIQUE (placeId, eventId, previousId)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS revisions_by_event ON event_revisions(placeId, eventId, sequence);
  CREATE TRIGGER IF NOT EXISTS keep_revisions BEFORE UPDATE ON event_revisions
    BEGIN SELECT RAISE(ABORT,'Append a new revision instead.'); END;
  CREATE TRIGGER IF NOT EXISTS retain_revisions BEFORE DELETE ON event_revisions
    BEGIN SELECT RAISE(ABORT,'Editorial history must be retained.'); END;
`

export class CommunityStore {
  private readonly db: DatabaseSync

  constructor(filename: string) {
    this.db = new DatabaseSync(filename)
    try {
      this.db.exec(schema)
    } catch (error) {
      this.db.close()
      throw error
    }
  }

  close() {
    this.db.close()
  }

  // Lock before checking the latest version so separate request handlers
  // cannot both successfully write a successor to the same version.
  private write<T>(operation: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = operation()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  private append(row: Submission, consentedAt: string) {
    this.db
      .prepare(
        `INSERT INTO submission_versions
      (id, version, placeId, kind, body, "when", byline, source, status, consentedAt, recordedAt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        row.id,
        row.version,
        row.placeId,
        row.kind,
        row.body,
        row.when,
        row.byline,
        row.source,
        row.status,
        consentedAt,
        new Date().toISOString(),
      )
    return row
  }

  submit(input: Draft, ownerHash: string): Submission {
    const content = draftFields(input)
    const id = randomUUID()
    const createdAt = new Date().toISOString()
    return this.write(() => {
      this.db
        .prepare('INSERT INTO submissions (id,ownerHash,createdAt) VALUES (?,?,?)')
        .run(id, owner(ownerHash), createdAt)
      return this.append({ id, ...content, status: 'pending', createdAt, version: 1 }, createdAt)
    })
  }

  mine(ownerHash: string): Submission[] {
    return this.db
      .prepare(
        `SELECT ${submissionColumns} FROM current_submissions
      WHERE ownerHash=? ORDER BY recordedAt DESC, id`,
      )
      .all(owner(ownerHash)) as Submission[]
  }

  queue(): Submission[] {
    return this.db
      .prepare(
        `SELECT ${submissionColumns} FROM current_submissions
      ORDER BY recordedAt DESC, id`,
      )
      .all() as Submission[]
  }

  published(placeId?: string): PublicMemory[] {
    // Project only public fields, and never fall back to earlier approved text.
    return this.db
      .prepare(
        `SELECT id, placeId, body, "when", byline, createdAt
      FROM current_submissions WHERE status='approved' AND kind='memory'
      AND (? IS NULL OR placeId=?) ORDER BY recordedAt DESC, id`,
      )
      .all(placeId ?? null, placeId ?? null) as PublicMemory[]
  }

  private current(id: string, version: number, ownerHash?: string) {
    check(
      typeof id === 'string' && Number.isSafeInteger(version) && version > 0,
      'Invalid contribution version.',
    )
    const row = this.db
      .prepare(
        `SELECT ${submissionColumns}, consentedAt FROM current_submissions
      WHERE id=? AND (? IS NULL OR ownerHash=?)`,
      )
      .get(id, ownerHash ?? null, ownerHash ?? null) as
      (Submission & { consentedAt: string }) | undefined
    check(row, missing, 404)
    check(row.version === version, conflict, 409)
    return row
  }

  edit(id: string, version: number, input: Draft, ownerHash: string): Submission {
    const content = draftFields(input)
    return this.write(() => {
      const { createdAt, kind, placeId } = this.current(id, version, owner(ownerHash))
      check(
        placeId === content.placeId && kind === content.kind,
        'A different place or type requires a new contribution.',
      )
      return this.append(
        { id, ...content, createdAt, status: 'pending', version: version + 1 },
        new Date().toISOString(),
      )
    })
  }

  moderate(id: string, version: number, status: 'approved' | 'declined'): void {
    check(status === 'approved' || status === 'declined', 'Choose a review decision.')
    this.write(() => {
      const { consentedAt, ...row } = this.current(id, version)
      check(row.status !== status, 'That decision is already recorded.', 409)
      this.append({ ...row, status, version: version + 1 }, consentedAt)
    })
  }

  withdraw(id: string, ownerHash: string): void {
    check(typeof id === 'string', 'Invalid contribution.')
    const result = this.db
      .prepare('DELETE FROM submissions WHERE id=? AND ownerHash=?')
      .run(id, owner(ownerHash))
    check(result.changes === 1, missing, 404)
  }

  revise(input: RevisionDraft): Revision {
    shape(input, ['placeId', 'eventId', 'date', 'text', 'source', 'reason', 'previousId'])
    const placeId = field(input.placeId, 'place', 128, 1)
    const eventId = field(input.eventId, 'event', 128, 1)
    const previousId = field(input.previousId, 'previous revision', 128)
    const revision = {
      id: randomUUID(),
      placeId,
      eventId,
      date: field(input.date, 'date label', 60, 1),
      text: field(input.text, 'description', 500, 5),
      source: citation(input.source, true),
      reason: field(input.reason, 'reason', 500, 5),
      createdAt: new Date().toISOString(),
    }
    return this.write(() => {
      const prior = this.db
        .prepare(
          `SELECT id FROM event_revisions WHERE placeId=? AND eventId=?
        ORDER BY sequence DESC LIMIT 1`,
        )
        .get(placeId, eventId)
      check((prior?.id ?? '') === previousId, conflict, 409)
      this.db
        .prepare(
          `INSERT INTO event_revisions
        (id,placeId,eventId,date,text,source,reason,createdAt,previousId) VALUES (?,?,?,?,?,?,?,?,?)`,
        )
        .run(
          revision.id,
          placeId,
          eventId,
          revision.date,
          revision.text,
          revision.source,
          revision.reason,
          revision.createdAt,
          previousId || null,
        )
      return revision
    })
  }

  revisions(placeId?: string): Revision[] {
    return this.db
      .prepare(
        `SELECT id,placeId,eventId,date,text,source,reason,createdAt
      FROM event_revisions WHERE ? IS NULL OR placeId=? ORDER BY sequence DESC`,
      )
      .all(placeId ?? null, placeId ?? null) as Revision[]
  }
}
