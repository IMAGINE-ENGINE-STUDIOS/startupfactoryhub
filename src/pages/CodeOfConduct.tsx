import SitePage from '@/components/site/SitePage';

const CodeOfConduct = () => {
  return (
    <SitePage>
      <div className="site-legal container mx-auto px-4 py-12 sm:px-6 lg:py-20">
        <header>
          <h1 className="site-title !text-[clamp(2rem,3.4vw,3rem)]">Event code of conduct</h1>
          <p className="mt-4 text-sm">Applies to all Startup Factory Hub events, in person, online, and hybrid — including conferences, workshops, pitch events, meetups, and community programs — and to all related spaces: event platforms, live-video rooms, chat, and social channels run by Startup Factory Hub.</p>
        </header>
        <div>
            <section>
              <h2>Our commitment</h2>
              <p>
                Startup Factory Hub is an AI venture builder and accelerator that builds startups and runs founder cohorts. Our events exist so that founders, builders, developers, investors, and partners can learn, build, and connect. We are committed to providing a welcoming, professional, and harassment-free experience for everyone, regardless of age, body size, disability, ethnicity, sex characteristics, gender identity and expression, level of experience, education, socio-economic status, nationality, personal appearance, race, religion, or sexual identity and orientation.
              </p>
            </section>

            <section>
              <h2>Who this covers</h2>
              <p>
                This Code of Conduct applies to everyone who takes part in a Startup Factory Hub event: attendees, speakers, mentors, judges, sponsors, partners, volunteers, and staff — in the event venue, in our online rooms and chats, and in event-related communications before, during, and after the event.
              </p>
            </section>

            <section>
              <h2>Expected behavior</h2>
              <ul>
                <li>Be respectful and considerate in speech and actions.</li>
                <li>Welcome newcomers and people with different backgrounds and experience levels.</li>
                <li>Give and receive constructive feedback gracefully.</li>
                <li>Focus on what is best for the community and for the work being built.</li>
                <li>Respect the schedule, the speakers, and other participants' time.</li>
                <li>Follow the instructions of event staff and venue personnel.</li>
              </ul>
            </section>

            <section>
              <h2>Unacceptable behavior</h2>
              <p>
                The following are not acceptable at any Startup Factory Hub event or event space:
              </p>
              <ul>
                <li>Harassment, intimidation, or discrimination in any form.</li>
                <li>Offensive, derogatory, or exclusionary comments or jokes related to a person's background or identity.</li>
                <li>Sexual language or imagery that is not appropriate for a professional event, including in talks, slides, chats, and shared materials.</li>
                <li>Unwelcome sexual attention or advances, and unwelcome physical contact.</li>
                <li>Stalking, following, or repeated unwanted contact, online or in person.</li>
                <li>Disrupting talks, workshops, or activities, including sustained interruption of sessions or chats.</li>
                <li>Publishing or threatening to publish another person's private information (doxxing) without their explicit permission.</li>
                <li>Recording, photographing, or screenshotting participants who have asked not to be recorded or photographed.</li>
                <li>Advocating for, or encouraging, any of the above behavior.</li>
                <li>Any conduct that would reasonably be considered inappropriate in a professional setting.</li>
              </ul>
            </section>

            <section>
              <h2>Reporting</h2>
              <p>
                If you experience or witness behavior that violates this Code of Conduct, or if you have any other concern, please report it as soon as possible:
              </p>
              <ul>
                <li><strong className="text-foreground">Email:</strong> info@startupfactoryhub.com — write "Code of Conduct" in the subject line.</li>
                <li><strong className="text-foreground">In person or live during an event:</strong> contact any member of the Startup Factory Hub event staff, who will connect you with the event organizer.</li>
                <li>Reports may be made anonymously by email; anonymous reports will be reviewed and acted on as fully as the information allows.</li>
              </ul>
              <p>
                Reports should include, where possible: what happened, when and where it happened (event, session, or room), who was involved, and any screenshots, links, or other evidence.
              </p>
            </section>

            <section>
              <h2>How reports are handled</h2>
              <ol>
                <li><strong className="text-foreground">Receipt and acknowledgment.</strong> The event organizer (or a designated Code of Conduct contact) acknowledges receipt of a report within one business day, and immediately during a live event where possible.</li>
                <li><strong className="text-foreground">Confidentiality.</strong> Reports are handled confidentially. The identity of the person reporting is not shared with the person reported without the reporter's consent, except where required for safety or by law.</li>
                <li><strong className="text-foreground">Review.</strong> The organizer reviews the report, may speak separately with the people involved and any witnesses, and decides on a response based on the facts available.</li>
                <li><strong className="text-foreground">Safety first.</strong> If a situation presents an immediate risk to anyone's safety, event staff may act at once — including removing a person from the event — before the review is complete.</li>
              </ol>
            </section>

            <section>
              <h2>Enforcement and consequences</h2>
              <p>
                Participants asked to stop unacceptable behavior are expected to comply immediately. If a participant engages in unacceptable behavior, the event organizer may take any action they deem appropriate, including:
              </p>
              <ul>
                <li>A verbal or written warning.</li>
                <li>Removal from a session or from the event, without refund.</li>
                <li>Exclusion from future Startup Factory Hub events, programs, and community spaces.</li>
                <li>Reporting the behavior to the participant's employer, institution, or other affiliated organization, where appropriate.</li>
                <li>In cases involving threats, violence, or illegal conduct, contacting venue security or law enforcement.</li>
              </ul>
              <p>
                Decisions of the event organizer on enforcement are final for that event. A person who is removed may request a review in writing to info@startupfactoryhub.com after the event.
              </p>
            </section>

            <section>
              <h2>Scope note for sponsored programs</h2>
              <p>
                Where a Startup Factory Hub event is run under a sponsor or partner program with its own code of conduct, the stricter standard applies. This policy is published at startupfactoryhub.com/code-of-conduct and is linked from every event page.
              </p>
            </section>

            <section>
              <p>
                This Code of Conduct is adapted from widely used community standards, including the Contributor Covenant and the Python Software Foundation's event Code of Conduct guidance. Startup Factory Hub reviews and updates this policy as needed.
              </p>
            </section>
        </div>
      </div>
    </SitePage>
  );
};

export default CodeOfConduct;
