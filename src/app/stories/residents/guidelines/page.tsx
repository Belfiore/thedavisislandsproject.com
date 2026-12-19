import type { Metadata } from 'next'
import Link from 'next/link'
import { StoryTabs } from '@/components/resident-stories/story-tabs'

export const metadata: Metadata = {
  title: 'Guidelines for resident stories',
  description: 'How resident stories are shared, reviewed, credited and removed, and how we protect your privacy.',
  alternates: { canonical: '/stories/residents/guidelines' },
}

export default function Guidelines() {
  return (
    <>
      <StoryTabs current="residents" />
      <section className="rsPage">
        <p className="eyebrow">Resident Stories</p>
        <h1>Guidelines, privacy and credit</h1>
        <p className="rsLegal rsNarrow" role="note">
          <strong>Draft for owner review.</strong> The privacy, consent and licence wording on this page has not yet
          been reviewed by someone qualified. It must be checked before accounts open to the public. This is not legal
          advice.
        </p>
        <div className="rsProse">
          <h2>What to share</h2>
          <p>
            Your own memories of Davis Islands, or stories your family told you. A shop, a street, a storm, a school
            day, a celebration, a loss. Write it the way you would tell it. Short is fine.
          </p>
          <ul>
            <li>Write about what you saw, heard and did. Say so when you are not sure of a date or a name.</li>
            <li>Be kind about people. Do not share anyone’s private address, phone number, health or money matters.</li>
            <li>Ask before naming a living neighbour, friend or relative who is not a public figure. If you cannot ask, leave the name out.</li>
            <li>Share only photographs you took, or that you have permission to share. Say who took them if you know.</li>
            <li>No advertising, no politics campaigns, and nothing hateful or cruel.</li>
          </ul>

          <h2>How a story is reviewed</h2>
          <p>
            Nothing you write is public until you send it and an editor reads it. Editors may publish it, send it back
            with a note, or decline it. Editors do not rewrite your words. If something needs to change, such as a
            private name, they send the story back with a note and you make the change.
          </p>
          <p>
            Resident stories are personal recollections. We label every one as a Resident Story so readers can tell it
            apart from our researched Island Stories, which cite their sources. A resident story never changes the
            research record by itself. If it points to something new, our researchers may look for evidence and will
            credit your story as the lead.
          </p>

          <h2>How you are credited</h2>
          <p>
            Stories show your first name and the first letter of your last name, for example “Margaret W.”. You can
            choose a pen name instead in Account settings. Your full name, email and residency details are private and
            seen only by our editors.
          </p>

          <h2>Your photographs</h2>
          <p>
            We keep the file you upload privately. Before anything is shown, we make a copy for the web and remove the
            hidden information cameras and phones add, including the place where the photo was taken. Only that copy
            is ever public, and only once your story is published.
          </p>

          <h2>Permission to publish</h2>
          <p>
            When you send a story, you confirm that it is yours to share, that you have permission for any photographs,
            and that you give the Davis Islands Project permission to show the story and photographs on this website,
            credited as you choose. You keep the copyright in your words and pictures.
          </p>

          <h2>Changing your mind</h2>
          <p>
            You can edit a published story at any time; the published version stays up until an editor reads your
            changes. You can withdraw a story from <Link href="/account/stories">My stories</Link> and it comes off the
            site straight away. To delete your account and everything you shared, use{' '}
            <Link href="/account/settings">Account settings</Link>. If someone reports a privacy problem with a story, we
            take it down first and review it after.
          </p>

          <h2>Reporting a problem</h2>
          <p>
            Every published story has a “Report an issue” link at the end. No account is needed. Tell us if a story
            shares private information, uses your photograph without permission, credits the wrong person, or is
            otherwise wrong or hurtful.
          </p>
        </div>
      </section>
    </>
  )
}
