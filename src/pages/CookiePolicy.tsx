import { LegalPage } from "@/components/site/Reading";
import { Link } from "react-router-dom";

const CookiePolicy = () => {
  return (
    <LegalPage shape="cookie" title="Cookie policy" note="Last updated: November 18, 2025">
      <section>
        <h2>What Are Cookies?</h2>
        <p>
          Cookies are small text files that are placed on your device (computer, smartphone, or tablet) when you visit websites. They are
          widely used to make websites work more efficiently and provide information to website owners. This Cookie Policy explains what
          cookies are, how we use them on Startup Factory Hub, and how you can manage your cookie preferences.
        </p>
      </section>
      <section>
        <h2>Why We Use Cookies</h2>
        <p>We use cookies and similar technologies to:</p>
        <ul>
          <li>Keep you signed in to your account</li>
          <li>Remember your preferences and settings</li>
          <li>Understand how you use our platform</li>
          <li>Improve our services and user experience</li>
          <li>Provide personalized content and recommendations</li>
          <li>Measure the effectiveness of our features</li>
          <li>Ensure the security of our platform</li>
          <li>Enable social media features and integrations</li>
        </ul>
      </section>
      <section>
        <h2>Types of Cookies We Use</h2>
        <div>
          <div>
            <h3>Essential Cookies (Required)</h3>
            <p>These cookies are necessary for the platform to function properly and cannot be disabled.</p>
            <ul>
              <li>
                <strong>Authentication:</strong> Keep you logged in to your account
              </li>
              <li>
                <strong>Security:</strong> Protect against fraudulent activity and secure your data
              </li>
              <li>
                <strong>Session management:</strong> Remember your actions during a browsing session
              </li>
              <li>
                <strong>Load balancing:</strong> Distribute network traffic for optimal performance
              </li>
            </ul>
          </div>

          <div>
            <h3>Analytics Cookies (Optional)</h3>
            <p>These cookies help us understand how visitors interact with our platform.</p>
            <ul>
              <li>
                <strong>Usage tracking:</strong> Which features are most popular
              </li>
              <li>
                <strong>Performance monitoring:</strong> How fast pages load
              </li>
              <li>
                <strong>Error tracking:</strong> Identify and fix technical issues
              </li>
              <li>
                <strong>User behavior:</strong> Navigation patterns and click behavior
              </li>
            </ul>
            <p>
              <strong>Third-party services:</strong> Google Analytics, Supabase Analytics
            </p>
          </div>

          <div>
            <h3>Functional Cookies (Optional)</h3>
            <p>These cookies enable enhanced functionality and personalization.</p>
            <ul>
              <li>
                <strong>Preferences:</strong> Remember your settings (theme, language, layout)
              </li>
              <li>
                <strong>Personalization:</strong> Customize content based on your role and interests
              </li>
              <li>
                <strong>AI recommendations:</strong> Improve matching accuracy over time
              </li>
              <li>
                <strong>Video conferencing:</strong> Enable Whereby meeting functionality
              </li>
            </ul>
          </div>

          <div>
            <h3>Marketing Cookies (Optional)</h3>
            <p>These cookies track your activity to deliver relevant advertising.</p>
            <ul>
              <li>
                <strong>Targeted advertising:</strong> Show relevant ads based on your interests
              </li>
              <li>
                <strong>Social media:</strong> Enable sharing and social features
              </li>
              <li>
                <strong>Campaign tracking:</strong> Measure marketing effectiveness
              </li>
              <li>
                <strong>Retargeting:</strong> Show ads after you leave our platform
              </li>
            </ul>
            <p>
              <strong>Third-party services:</strong> Google Ads, LinkedIn Ads, Facebook Pixel
            </p>
          </div>
        </div>
      </section>
      <section>
        <h2>Third-Party Cookies</h2>
        <p>We use services from trusted third-party providers that may set their own cookies:</p>
        <ul>
          <li>
            <strong>Supabase:</strong> Authentication, database, and analytics
          </li>
          <li>
            <strong>Google Services:</strong> Analytics, authentication, and advertising
          </li>
          <li>
            <strong>Whereby:</strong> Video conferencing functionality
          </li>
          <li>
            <strong>Social Media Platforms:</strong> LinkedIn, Twitter, Facebook integration
          </li>
        </ul>
        <p>These third parties have their own privacy policies, and we encourage you to review them.</p>
      </section>
      <section>
        <h2>How to Manage Cookies</h2>

        <h3>Browser Settings</h3>
        <p>Most web browsers allow you to control cookies through their settings. You can:</p>
        <ul>
          <li>View what cookies have been set</li>
          <li>Block third-party cookies</li>
          <li>Block cookies from specific websites</li>
          <li>Block all cookies</li>
          <li>Delete cookies when you close your browser</li>
          <li>Delete all cookies</li>
        </ul>

        <div className="site-note">
          <p>
            <strong>Important:</strong> Blocking or deleting cookies may impact your experience on our platform. Essential features like
            authentication may not work properly if you disable all cookies.
          </p>
        </div>

        <h3>Browser-Specific Instructions</h3>
        <ul>
          <li>
            <strong>Chrome:</strong> Settings → Privacy and security → Cookies and other site data
          </li>
          <li>
            <strong>Firefox:</strong> Settings → Privacy & Security → Cookies and Site Data
          </li>
          <li>
            <strong>Safari:</strong> Preferences → Privacy → Manage Website Data
          </li>
          <li>
            <strong>Edge:</strong> Settings → Cookies and site permissions → Manage and delete cookies
          </li>
        </ul>

        <h3>Opt-Out Options</h3>
        <p>You can opt out of certain cookies:</p>
        <ul>
          <li>
            <a
              href="https://tools.google.com/dlpage/gaoptout"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              Google Analytics Opt-out
            </a>
          </li>
          <li>
            <a
              href="https://optout.networkadvertising.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              Network Advertising Initiative Opt-out
            </a>
          </li>
          <li>
            <a href="https://optout.aboutads.info/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              Digital Advertising Alliance Opt-out
            </a>
          </li>
        </ul>
      </section>
      <section>
        <h2>Do Not Track Signals</h2>
        <p>
          Some browsers include a "Do Not Track" (DNT) feature that signals to websites that you do not want to be tracked. Currently, there
          is no industry standard for how to respond to DNT signals. We do not currently respond to DNT signals, but we respect your privacy
          choices and provide cookie management options as described above.
        </p>
      </section>
      <section>
        <h2>How Long Do Cookies Last?</h2>
        <div>
          <div>
            <h3>Session Cookies</h3>
            <p>These are temporary cookies that expire when you close your browser.</p>
          </div>
          <div>
            <h3>Persistent Cookies</h3>
            <p>
              These remain on your device until they expire or you delete them. Duration varies from a few days to several years, depending
              on their purpose.
            </p>
          </div>
        </div>
      </section>
      <section>
        <h2>Changes to This Cookie Policy</h2>
        <p>
          We may update this Cookie Policy from time to time to reflect changes in our practices or for other operational, legal, or
          regulatory reasons. We encourage you to review this policy periodically. The "Last updated" date at the top indicates when this
          policy was last revised.
        </p>
      </section>
      <section>
        <h2>More Information</h2>
        <p>
          For more information about how we process your personal data, please see our{" "}
          <Link to="/privacy-policy" className="text-primary hover:underline">
            Privacy Policy
          </Link>
          . For questions about our use of cookies and other tracking technologies, please refer to the contact information below.
        </p>
      </section>
      <section>
        <h2>Contact Us</h2>
        <p>If you have any questions about our use of cookies, please contact us:</p>
        <ul>
          <li>
            <strong>Email:</strong> privacy@startupfactoryhub.com
          </li>
          <li>
            <strong>Support:</strong> support@startupfactoryhub.com
          </li>
        </ul>
      </section>
    </LegalPage>
  );
};

export default CookiePolicy;
