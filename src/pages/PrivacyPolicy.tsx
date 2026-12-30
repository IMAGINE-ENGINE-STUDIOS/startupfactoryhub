import SitePage from '@/components/site/SitePage';
import { Link } from "react-router-dom";

const PrivacyPolicy = () => {
  return (
    <SitePage>
      <div className="site-legal container mx-auto px-4 py-12 sm:px-6 lg:py-20">
        <header>
          <h1 className="site-title !text-[clamp(2rem,3.4vw,3rem)]">Privacy policy</h1>
          <p className="mt-4 text-sm">Last updated: December 28, 2026</p>
        </header>
        <div>            
            {/* Introduction */}
            <section>
              <h2>Introduction</h2>
              <p>
                At Startup Factory Hub, we take your privacy seriously. This Privacy Policy explains how we collect, 
                use, disclose, and safeguard your information when you use our platform. Please read this privacy 
                policy carefully. If you do not agree with the terms of this privacy policy, please do not access the site.
              </p>
            </section>

            {/* Information We Collect */}
            <section>
              <h2>Information We Collect</h2>
              
              <h3>Personal Information</h3>
              <p>
                We collect information that you provide directly to us when you:
              </p>
              <ul>
                <li>Create an account (name, email, password, role)</li>
                <li>Complete your profile (bio, expertise, company information)</li>
                <li>Upload documents, pitch decks, or resumes</li>
                <li>Participate in mentorship sessions or investor meetings</li>
                <li>Post content, comments, or messages</li>
                <li>Apply for jobs or internships</li>
                <li>Contact customer support</li>
              </ul>

              <h3>Automatically Collected Information</h3>
              <p>
                When you access our platform, we automatically collect:
              </p>
              <ul>
                <li>Device information (IP address, browser type, operating system)</li>
                <li>Usage data (pages viewed, time spent, click patterns)</li>
                <li>Location information (with your permission)</li>
                <li>Cookies and similar tracking technologies</li>
              </ul>
            </section>

            {/* How We Use Your Information */}
            <section>
              <h2>How We Use Your Information</h2>
              <p>
                We use the information we collect to:
              </p>
              <ul>
                <li>Provide, operate, and maintain our platform</li>
                <li>Match you with relevant mentors, investors, and opportunities</li>
                <li>Process your applications and transactions</li>
                <li>Send you notifications, updates, and marketing communications</li>
                <li>Analyze platform usage and improve our services</li>
                <li>Detect, prevent, and address technical issues or fraudulent activity</li>
                <li>Comply with legal obligations</li>
                <li>Facilitate collaboration and community features</li>
              </ul>
            </section>

            {/* Data Security */}
            <section>
              <h2>Data Security</h2>
              <p>
                We implement appropriate technical and organizational security measures to protect your personal 
                information against unauthorized access, alteration, disclosure, or destruction. These measures include:
              </p>
              <ul>
                <li>Encryption of data in transit and at rest</li>
                <li>Regular security assessments and audits</li>
                <li>Access controls and authentication protocols</li>
                <li>Secure data storage with Supabase infrastructure</li>
                <li>Regular backups and disaster recovery procedures</li>
              </ul>
            </section>

            {/* Information Sharing */}
            <section>
              <h2>Information Sharing and Disclosure</h2>
              <p>
                We may share your information in the following circumstances:
              </p>
              <ul>
                <li><strong>With your consent:</strong> When you explicitly authorize us to share your information</li>
                <li><strong>With other users:</strong> Profile information visible to other community members</li>
                <li><strong>Service providers:</strong> Third-party vendors who help us operate our platform</li>
                <li><strong>Legal requirements:</strong> When required by law or to protect our rights</li>
                <li><strong>Business transfers:</strong> In connection with a merger, acquisition, or sale of assets</li>
              </ul>
            </section>

            {/* Google Account Data: required by Google's API Services User Data Policy */}
            <section id="google-account-data">
              <h2>Google Account Data</h2>
              <p>
                You can choose to connect your Google account so that your AI agents can work in it for you.
                Connecting is optional.
              </p>
              <ul>
                <li><strong>What we access:</strong> your Google email address, and the permissions you accept on Google's screen. These let your agents send email from your Gmail, view and create events in your Google Calendar, and create files in Google Drive and work with those files. If you are asked for and accept permission to read Gmail or Drive, your agents can also search and read your emails and files.</li>
                <li><strong>How we use it:</strong> only to carry out what you ask your agents to do. An agent asks for your approval before it sends an email or creates an event or a file.</li>
                <li><strong>What we store:</strong> your connection keys, encrypted, and the conversations with your agents, which can include information the agents found in your Google account.</li>
                <li><strong>Who receives it:</strong> the AI providers that run your agents (such as Google, Modal, OpenAI and Groq) process the content needed to answer you, and our hosting provider stores it. We do not sell this data, use it for advertising, or use it to train general AI models.</li>
                <li><strong>Who can read it:</strong> our staff do not read it unless you agree to it for a specific case, it is needed for security, or the law requires it.</li>
                <li>
                  <strong>How to stop:</strong> disconnect Google at any time on the{" "}
                  <Link to="/tools" className="text-primary hover:underline">Tools page</Link>, under Connected Apps, or in{" "}
                  <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer" className="text-primary hover:underline">your Google account</a>.
                  Disconnecting deletes your connection keys. To delete saved conversations, write to{" "}
                  <a href="mailto:privacy@startupfactoryhub.com" className="text-primary hover:underline">privacy@startupfactoryhub.com</a>.
                </li>
              </ul>
              <p>
                Our use and transfer of information received from Google APIs adheres to the{" "}
                <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer" className="text-primary hover:underline">Google API Services User Data Policy</a>,
                including the Limited Use requirements. For this data, this section applies over the rest of this policy.
              </p>
            </section>

            {/* Your Rights */}
            <section>
              <h2>Your Privacy Rights</h2>
              <p>
                You have the following rights regarding your personal information:
              </p>
              <ul>
                <li><strong>Access:</strong> Request a copy of your personal data</li>
                <li><strong>Correction:</strong> Update or correct inaccurate information</li>
                <li><strong>Deletion:</strong> Request deletion of your personal data</li>
                <li><strong>Portability:</strong> Receive your data in a machine-readable format</li>
                <li><strong>Opt-out:</strong> Unsubscribe from marketing communications</li>
                <li><strong>Restrict processing:</strong> Limit how we use your data</li>
              </ul>
              <p>
                To exercise these rights, please contact us at{" "}
                <a href="mailto:privacy@startupfactoryhub.com" className="text-primary hover:underline">
                  privacy@startupfactoryhub.com
                </a>
              </p>
            </section>

            {/* Cookies */}
            <section>
              <h2>Cookies and Tracking</h2>
              <p>
                We use cookies and similar tracking technologies to enhance your experience on our platform. 
                You can control cookie preferences through your browser settings. For more information, 
                please see our{" "}
                <Link to="/cookie-policy" className="text-primary hover:underline">Cookie Policy</Link>.
              </p>
            </section>

            {/* Children's Privacy */}
            <section>
              <h2>Children's Privacy</h2>
              <p>
                Our platform is not intended for children under 13 years of age. We do not knowingly collect 
                personal information from children under 13. If you are a parent or guardian and believe we 
                have collected information from your child, please contact us immediately.
              </p>
            </section>

            {/* International Users */}
            <section>
              <h2>International Data Transfers</h2>
              <p>
                Your information may be transferred to and processed in countries other than your own. 
                We ensure appropriate safeguards are in place to protect your data in accordance with 
                this Privacy Policy and applicable data protection laws.
              </p>
            </section>

            {/* Changes to Policy */}
            <section>
              <h2>Changes to This Privacy Policy</h2>
              <p>
                We may update this Privacy Policy from time to time. We will notify you of any changes by 
                posting the new Privacy Policy on this page and updating the "Last updated" date. You are 
                advised to review this Privacy Policy periodically for any changes.
              </p>
            </section>

            {/* Contact */}
            <section>
              <h2>Contact Us</h2>
              <p>
                If you have any questions about this Privacy Policy, please contact us:
              </p>
              <ul>
                <li><strong>Email:</strong> privacy@startupfactoryhub.com</li>
                <li><strong>Support:</strong> support@startupfactoryhub.com</li>
              </ul>
            </section>
        </div>
      </div>
    </SitePage>
  );
};

export default PrivacyPolicy;
