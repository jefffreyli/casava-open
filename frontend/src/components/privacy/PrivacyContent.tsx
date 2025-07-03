"use client";

import { PrivacySection } from "./PrivacySection";

export const PrivacyContent: React.FC = () => {
  return (
    <div className="space-y-8">
      <PrivacySection title="1. Information We Collect">
        <p>
          We collect information you provide directly to us, such as when you
          create an account, use our services, or contact us for support.
        </p>
        <p>
          <strong>Personal Information:</strong>
        </p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>Name and email address</li>
          <li>Phone number (optional)</li>
          <li>Housing preferences and search criteria</li>
          <li>Saved listings and search history</li>
          <li>Communication preferences</li>
        </ul>
        <p>
          <strong>Automatically Collected Information:</strong>
        </p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>Device information and IP address</li>
          <li>Usage data and interaction patterns</li>
          <li>Location data (with your permission)</li>
          <li>Cookies and similar tracking technologies</li>
        </ul>
      </PrivacySection>

      <PrivacySection title="2. How We Use Your Information">
        <p>
          We use the information we collect to provide, maintain, and improve
          our services:
        </p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>Provide personalized housing recommendations</li>
          <li>Send notifications about new listings matching your criteria</li>
          <li>Improve our search algorithms and user experience</li>
          <li>Communicate with you about our services</li>
          <li>Analyze usage patterns to enhance our platform</li>
          <li>Prevent fraud and ensure platform security</li>
        </ul>
      </PrivacySection>

      <PrivacySection title="3. Information Sharing and Disclosure">
        <p>
          We do not sell, trade, or rent your personal information to third
          parties. We may share your information in the following limited
          circumstances:
        </p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>
            <strong>Service Providers:</strong> Third-party vendors who help us
            operate our platform
          </li>
          <li>
            <strong>Legal Requirements:</strong> When required by law or to
            protect our rights
          </li>
          <li>
            <strong>Business Transfers:</strong> In connection with a merger,
            acquisition, or sale of assets
          </li>
          <li>
            <strong>Consent:</strong> When you explicitly authorize us to share
            your information
          </li>
        </ul>
      </PrivacySection>

      <PrivacySection title="4. Third-Party Services">
        <p>
          Casava aggregates housing listings from various third-party sources
          including Craigslist, Facebook Marketplace, and other rental
          platforms. We do not control these third-party services and are not
          responsible for their privacy practices.
        </p>
        <p>
          When you interact with listings from third-party sources, you may be
          subject to their respective privacy policies and terms of service.
        </p>
      </PrivacySection>

      <PrivacySection title="5. Data Security">
        <p>
          We implement appropriate technical and organizational measures to
          protect your personal information against unauthorized access,
          alteration, disclosure, or destruction.
        </p>
        <p>Security measures include:</p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>Encryption of data in transit and at rest</li>
          <li>Regular security assessments and updates</li>
          <li>Access controls and authentication protocols</li>
          <li>Secure data storage and backup procedures</li>
        </ul>
      </PrivacySection>

      <PrivacySection title="6. Cookies and Tracking Technologies">
        <p>
          We use cookies and similar technologies to enhance your experience on
          our platform:
        </p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>
            <strong>Essential Cookies:</strong> Required for basic site
            functionality
          </li>
          <li>
            <strong>Analytics Cookies:</strong> Help us understand how you use
            our service
          </li>
          <li>
            <strong>Preference Cookies:</strong> Remember your settings and
            preferences
          </li>
          <li>
            <strong>Marketing Cookies:</strong> Deliver relevant content and
            advertisements
          </li>
        </ul>
        <p>You can control cookie settings through your browser preferences.</p>
      </PrivacySection>

      <PrivacySection title="7. Your Rights and Choices">
        <p>
          You have the following rights regarding your personal information:
        </p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>
            <strong>Access:</strong> Request access to your personal data
          </li>
          <li>
            <strong>Correction:</strong> Update or correct inaccurate
            information
          </li>
          <li>
            <strong>Deletion:</strong> Request deletion of your personal data
          </li>
          <li>
            <strong>Portability:</strong> Receive a copy of your data in a
            portable format
          </li>
          <li>
            <strong>Opt-out:</strong> Unsubscribe from marketing communications
          </li>
        </ul>
        <p>
          To exercise these rights, please contact us using the information
          provided below.
        </p>
      </PrivacySection>

      <PrivacySection title="8. Data Retention">
        <p>
          We retain your personal information for as long as necessary to
          provide our services and fulfill the purposes outlined in this privacy
          policy. When you delete your account, we will delete or anonymize your
          personal information within 30 days.
        </p>
      </PrivacySection>

      <PrivacySection title="9. Children's Privacy">
        <p>
          Our service is not intended for individuals under the age of 18. We do
          not knowingly collect personal information from children under 18. If
          we become aware that we have collected such information, we will take
          steps to delete it promptly.
        </p>
      </PrivacySection>

      <PrivacySection title="10. Changes to This Privacy Policy">
        <p>
          We may update this privacy policy from time to time to reflect changes
          in our practices or for other operational, legal, or regulatory
          reasons. We will notify you of any material changes via email or
          through our service.
        </p>
      </PrivacySection>

      <PrivacySection title="11. Contact Us">
        <p>
          If you have any questions about this privacy policy or our data
          practices, please contact us:
        </p>
        <div className="bg-gray-50 p-4 rounded-lg">
          <p className="font-medium">Email: privacy@casava.com</p>
          <p className="font-medium">Support: support@casava.com</p>
          <p className="font-medium">Data Protection Officer: dpo@casava.com</p>
        </div>
      </PrivacySection>
    </div>
  );
};
