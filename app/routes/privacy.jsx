export const meta = () => [{ title: "MOBIPOP Privacy Policy" }];

const styles = {
  page: {
    maxWidth: 720,
    margin: "0 auto",
    padding: "40px 20px 80px",
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    lineHeight: 1.6,
    color: "#202223",
  },
};

export default function Privacy() {
  return (
    <main style={styles.page}>
      <h1>MOBIPOP Privacy Policy</h1>
      <p>Last updated: October 22, 2026</p>

      <p>
        MOBIPOP (the &ldquo;App&rdquo;) is a Shopify app operated by MobiDrag
        that shows recent-purchase popups on a merchant&rsquo;s online store.
        This policy explains what data the App handles when a merchant installs
        it and when shoppers visit a store that uses it.
      </p>

      <h2>Information we collect from merchants</h2>
      <ul>
        <li>
          Your store&rsquo;s myshopify.com domain and the access token Shopify
          issues so the App can work with your store.
        </li>
        <li>
          The name and email address of the staff user who installed the App,
          as provided by Shopify during authentication.
        </li>
        <li>
          Settings and content you create in the App, such as popup
          appearance, trigger settings, campaigns, messages and discount codes.
        </li>
      </ul>

      <h2>Information we collect about orders and products</h2>
      <p>
        When an order is created, the App receives it from Shopify and stores
        only the order ID, the product ID, product name and product image of
        the first line item, the quantity, and the order time. We keep the
        most recent 100 purchases per store; older records are deleted
        automatically. The App does not store customer names, email addresses,
        phone numbers or addresses, and popups show the text &ldquo;Someone
        just purchased&rdquo; rather than any customer details.
      </p>

      <h2>Information about shoppers</h2>
      <p>
        We do not collect personal information about shoppers who visit a
        store. The App only keeps anonymous counters of how many times a popup
        was shown or clicked, with no visitor, customer or session
        identifiers.
      </p>

      <h2>How we use information</h2>
      <p>
        We use this information only to provide the App: to display purchase
        popups and campaigns, to let merchants configure them, and to show
        merchants basic popup statistics. We do not sell personal information
        and we do not use it for advertising.
      </p>

      <h2>Sharing</h2>
      <p>
        We share data only with Shopify, as needed to operate the App, and with
        infrastructure providers that host the App on our behalf. We may
        disclose information if required by law.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        When you uninstall the App, your access sessions are deleted right
        away. Shopify then sends us a data-erasure request 48 hours after
        uninstall, and we delete all remaining store data (settings,
        campaigns, recent purchases and popup counters). You can also ask us
        to delete your data sooner by emailing{" "}
        <a href="mailto:info@mobidrag.com">info@mobidrag.com</a>.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live, you may have the right to access, correct
        or delete the personal information we hold about you. Contact us at the
        address below and we will respond within a reasonable time.
      </p>

      <h2>Security</h2>
      <p>
        Data is transmitted over HTTPS and access to our servers is
        restricted. No method of transmission or storage is completely secure,
        but we work to protect the data we hold.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        We may update this policy from time to time. The date above shows when
        it was last changed.
      </p>

      <h2>Contact</h2>
      <p>
        MobiDrag &mdash;{" "}
        <a href="mailto:info@mobidrag.com">info@mobidrag.com</a>
      </p>
    </main>
  );
}
