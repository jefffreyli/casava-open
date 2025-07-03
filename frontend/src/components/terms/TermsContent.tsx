"use client";

import { TermsSection } from "./TermsSection";

export const TermsContent: React.FC = () => {
  return (
    <div className="space-y-8">
      <TermsSection title="1. Acceptance of Terms">
        <p>
          By accessing and using Casava, you accept and agree to be bound by the
          terms and provision of this agreement. If you do not agree to abide by
          the above, please do not use this service.
        </p>
      </TermsSection>

      <TermsSection title="2. Description of Service">
        <p>
          Casava is a housing discovery platform that aggregates rental listings
          from various sources to help users find suitable housing options. We
          provide search, filtering, and comparison tools to enhance your
          housing search experience.
        </p>
      </TermsSection>

      <TermsSection title="3. User Accounts">
        <p>
          To access certain features of our service, you may be required to
          create an account. You are responsible for safeguarding the password
          and for maintaining the confidentiality of your account.
        </p>
        <p>
          You agree to accept responsibility for all activities that occur under
          your account or password.
        </p>
      </TermsSection>

      <TermsSection title="4. Acceptable Use">
        <p>
          You agree not to use the service for any unlawful purpose or any
          purpose prohibited under this clause. You agree not to use the service
          in any way that could damage the service or impair anyone else&apos;s
          use of it.
        </p>
        <p>You agree not to use the service to:</p>
        <ul className="list-disc list-inside ml-4 space-y-2">
          <li>Transmit any content that is unlawful, harmful, or offensive</li>
          <li>Attempt to gain unauthorized access to our systems</li>
          <li>Interfere with or disrupt our service or servers</li>
          <li>
            Use automated systems to access our service without permission
          </li>
        </ul>
      </TermsSection>

      <TermsSection title="5. Data and Privacy">
        <p>
          We respect your privacy and are committed to protecting your personal
          data. Our collection and use of personal information is governed by
          our Privacy Policy, which is incorporated into these Terms by
          reference.
        </p>
      </TermsSection>

      <TermsSection title="6. Third-Party Content">
        <p>
          Casava aggregates housing listings from various third-party sources.
          We do not guarantee the accuracy, completeness, or reliability of any
          third-party content. Users should verify all listing information
          directly with property owners or agents.
        </p>
      </TermsSection>

      <TermsSection title="7. Limitation of Liability">
        <p>
          In no event shall Casava be liable for any indirect, incidental,
          special, consequential, or punitive damages, including without
          limitation, loss of profits, data, use, goodwill, or other intangible
          losses.
        </p>
      </TermsSection>

      <TermsSection title="8. Modifications to Terms">
        <p>
          We reserve the right to modify these terms at any time. We will notify
          users of any significant changes via email or through our service.
          Your continued use of the service after such modifications constitutes
          acceptance of the updated terms.
        </p>
      </TermsSection>

      <TermsSection title="9. Termination">
        <p>
          We may terminate or suspend your account and access to the service
          immediately, without prior notice or liability, for any reason,
          including without limitation if you breach the Terms.
        </p>
      </TermsSection>

      <TermsSection title="10. Contact Information">
        <p>
          If you have any questions about these Terms of Service, please contact
          us at:
        </p>
        <div className="bg-gray-50 p-4 rounded-lg">
          <p className="font-medium">Email: legal@casava.com</p>
          <p className="font-medium">Support: support@casava.com</p>
        </div>
      </TermsSection>
    </div>
  );
};
