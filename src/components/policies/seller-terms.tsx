import Link from "next/link";
import { PolicySection, ToConfirm, policyLink } from "./policy-page";

/**
 * The text shops accept, shown at /policies/seller-terms and /vendor/terms. If you change what it means, also change
 * `SELLER_TERMS_VERSION`, so every shop is asked again. Git keeps the text of each version.
 */
export function SellerTerms() {
  return (
    <>
      <PolicySection title="Opening and keeping a shop">
        <ul>
          <li>Give true details about yourself, your business and your bank account, and keep them up to date.</li>
          <li>We check every application and can say no. We tell you the reason.</li>
          <li>You need a paid plan for customers to see your shop. The price and product limit are shown when you choose the plan.</li>
        </ul>
      </PolicySection>
      <PolicySection title="You are the seller">
        <ul>
          <li>The sale or rental is between you and the customer. You are responsible for your products, prices, taxes and any licence you need.</li>
          <li>Describe items honestly. Use only photos, names and logos you have the right to use.</li>
          <li>
            Don&apos;t list anything on the{" "}
            <Link href="/policies/prohibited-items" className={policyLink}>
              Prohibited items
            </Link>{" "}
            list.
          </li>
        </ul>
      </PolicySection>
      <PolicySection title="Orders and delivery">
        <ul>
          <li>Set your delivery fee, keep your stock correct, and confirm or cancel orders quickly.</li>
          <li>Pack well, deliver to the customer, and add the courier and tracking number.</li>
          <li>Collect only the amount shown on the order. Record the cash and the delivery truthfully.</li>
          <li>
            <ToConfirm>how soon a shop must confirm and send an order</ToConfirm>
          </li>
        </ul>
      </PolicySection>
      <PolicySection title="Commission and money">
        <ul>
          <li>You pay commission on the items sold, after any coupon, when an order is delivered. You pay none on delivery fees or cancelled orders.</li>
          <li>The commission is 5% at launch. Your current rate is on your Money page. Each order keeps the rate it was placed with, so a change affects new orders only.</li>
          <li>When a customer gets a refund, we give back the commission for the refunded part.</li>
          <li>You pay for the coupons you create. acyncravers.lk pays for the coupons it creates.</li>
          <li>Usually you or your courier collect the cash, and you pay us the commission. If we collected the cash, we pay you the rest.</li>
          <li>
            Your Money page shows every amount. <ToConfirm>how often shops settle, what happens if they pay late, and how much notice you give before raising the commission</ToConfirm>
          </li>
        </ul>
      </PolicySection>
      <PolicySection title="Returns and refunds">
        <ul>
          <li>
            Follow the{" "}
            <Link href="/policies/returns" className={policyLink}>
              Returns &amp; refunds
            </Link>{" "}
            page. Answer every request, and pay approved refunds yourself unless we agree otherwise.
          </li>
          <li>If a customer asks us to review a refusal, our decision counts on the site.</li>
        </ul>
      </PolicySection>
      <PolicySection title="Rentals">
        <p>Quote the full price and deposit before the customer accepts, hand over safe and working gear, and return the deposit when the gear comes back in order.</p>
      </PolicySection>
      <PolicySection title="Customer details">
        <p>Use customers&apos; names, numbers and addresses only for their order or booking. Don&apos;t send them adverts, share their details with others or keep them longer than you need.</p>
      </PolicySection>
      <PolicySection title="Suspension and leaving">
        <ul>
          <li>We can hide a product or rental, or suspend a shop, if these terms are broken or customers are at risk. You see the reason in your dashboard and can ask us to look again.</li>
          <li>While suspended, you must still finish open orders, confirmed bookings, returns and payments.</li>
          <li>
            You can stop selling at any time after finishing the same things. <ToConfirm>refunds of plan fees when a shop leaves or is suspended</ToConfirm>
          </li>
        </ul>
      </PolicySection>
      <PolicySection title="Changes">
        <p>If these terms change in a way that matters, we ask you to accept the new version in your dashboard. Sri Lankan law applies.</p>
      </PolicySection>
    </>
  );
}
