// Shared by the route boundary and the client. Only PublicMemory is suitable
// for a reader. Correction evidence and the review state remain private.
export type Submission = {
  id: string
  placeId: string
  kind: 'memory' | 'correction'
  body: string
  when: string
  byline: string
  source: string
  status: 'pending' | 'approved' | 'declined'
  createdAt: string
  version: number
}

export type Draft = Pick<Submission, 'placeId' | 'kind' | 'body' | 'when' | 'byline' | 'source'> & {
  consent: boolean
}

export type PublicMemory = Pick<
  Submission,
  'id' | 'placeId' | 'body' | 'when' | 'byline' | 'createdAt'
>

export type Revision = {
  id: string
  placeId: string
  eventId: string
  date: string
  text: string
  source: string
  reason: string
  createdAt: string
}

export type RevisionDraft = Omit<Revision, 'id' | 'createdAt'> & { previousId: string }
