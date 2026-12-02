// Email templates written in the Studio's own light markup, turned into the email's HTML.
// No imports: the Studio (the editor's live preview) and the Worker (the real email) both use this file, so what the
// editor shows is what is sent. Everything typed is escaped first; only the marks below become HTML.
//
//   # Heading        ## Smaller heading      - list item      > quote      ---  (a line)
//   **bold**  *italic*  __underline__  ~~strike~~  ==highlight==  `code`
//   [words](https://link)      [[Button words]](https://link)
//   {small:words}  {muted:words}  {big:words}
//   {name} and the other words in curly brackets are filled in; a block (like {items}) goes on a line of its own.

export type MailKind = {
  label: string;
  /** Words in curly brackets this email knows, and what each stands for. */
  vars: [string, string][];
  /** Blocks: each goes on a line of its own and is drawn by the site (a table, the code, a button). */
  blocks: [string, string][];
  /** The standard email, written in the markup (what "Start from the standard email" puts in the box). */
  std: string;
  subject: string;
  /** Made-up values for the preview and the test email. */
  sample: Record<string, string>;
  /** A DIY Studio email: its standard email is the Studio's card layout (logo, heading, text, footer bar), and it is sent in that layout until a template is saved. */
  diy?: boolean;
};
const ORDER_VARS: [string, string][] = [["name", "the customer's name"], ["order", "the order number"], ["total", "the order's total"], ["site", "your site's name"], ["when", "delivery or pickup time"]];
const ORDER_SAMPLE = { name: "Asha Verma", order: "#1042", total: "₹1,480", site: "Your site", when: "Delivery, today 7:30 pm", items: "• 2 × Sample item one\n• 1 × Sample item two", courier: "Delhivery", tracking: "DL123456789IN", tracklink: "https://example.com/track/DL123456789IN" };
const DETAILS_SAMPLE = "Name: Asha Verma\nEmail: asha@example.com\nPhone: 98765 43210\nMessage: Hello, I'd like to know more.";
const status = (label: string, head: string, was: string, foot: string): MailKind => ({ label, vars: ORDER_VARS, blocks: [["items", "the list of items"]], subject: `Your order {order} ${was}`, std: `# ${head}\n\nHi {name}, your order {order} from {site} ${was}.${foot ? `\n\n{muted:${foot}}` : ""}`, sample: ORDER_SAMPLE });
export const MAIL_KINDS: Record<string, MailKind> = {
  signin: { label: "Sign-in code email", vars: [["site", "your site's name"], ["email", "the address signing in"]], blocks: [["code", "the 6-digit code, large"]], subject: "Your sign-in code",
    std: "# Your sign-in code\n\nEnter this code to sign in to {site}:\n\n{code}\n\n{muted:It works for 10 minutes. If you didn't ask for it, ignore this email.}", sample: { site: "Your site", email: "you@example.com", code: "482 913" } },
  order: { label: "Order confirmation to the customer", vars: ORDER_VARS, blocks: [["items", "the list of items"]], subject: "Thanks for your order {order}",
    std: "# We've got your order\n\nHi {name},\n\nThanks for your order {order} from {site}. We've received it and will get it ready soon.\n\nOrder total: **{total}**\n\n{muted:Your order}\n\n{items}\n\n{muted:Questions? Just reply to this email.}", sample: ORDER_SAMPLE },
  orderOwner: { label: "New-order email to you", vars: [["name", "the customer's name"], ["order", "the order number"], ["total", "the order's total"], ["site", "your site's name"], ["email", "the customer's email"]], blocks: [["details", "everything the customer filled in"]], subject: "New order {order} ({total}) from {name}",
    std: "New order **{order}** on the {site} website.\n\n{details}\n\n{muted:It is also saved under Purchased orders in the site's admin page.}", sample: { ...ORDER_SAMPLE, email: "asha@example.com", details: "Name: Asha Verma\nPhone: 98765 43210\nOrder: #1042\nTotal: ₹1,480\nItems: 2 × Sample item one, 1 × Sample item two" } },
  shipped: { label: "Shipped email", vars: [...ORDER_VARS, ["courier", "the courier's name"], ["tracking", "the tracking number"], ["tracklink", "the tracking page's address"]], blocks: [["items", "the list of items"]], subject: "Your order {order} has shipped",
    std: "# Your order is on its way\n\nHi {name}, your order {order} from {site} has shipped with {courier}.\n\nTracking number: `{tracking}`\n\n[[Track your parcel]]({tracklink})\n\n{muted:Thank you for shopping with us.}", sample: ORDER_SAMPLE },
  "status.ready": status("Order ready email", "Your order is ready", "is ready", "Thank you!"),
  "status.out": status("Out for delivery email", "On its way to you", "is out for delivery", "Thank you!"),
  "status.done": status("Order complete email", "Order complete", "is complete", "Thank you for choosing us."),
  "status.cancelled": status("Order cancelled email", "Order cancelled", "was cancelled", "If you didn't ask for this, just reply to this email."),
  enquiry: { label: "Enquiry email to you", vars: [["name", "the visitor's name"], ["email", "the visitor's email"], ["site", "your site's name"], ["page", "the page the form was on"]], blocks: [["details", "everything the visitor filled in"]], subject: "New enquiry from {name}",
    std: "New enquiry from the {site} website.\n\n{details}\n\n{muted:It is also saved under Enquiries in the site's admin page.}", sample: { name: "Asha Verma", email: "asha@example.com", site: "Your site", page: "Contact", details: DETAILS_SAMPLE } },
  reply: { label: "Thank-you email to the visitor", vars: [["name", "the visitor's name"], ["site", "your site's name"]], blocks: [["details", "a copy of what they sent"]], subject: "Thank you for contacting {site}",
    std: "Hi {name},\n\nThank you for your message. We have received it and will get back to you soon.\n\n{site}", sample: { name: "Asha Verma", email: "asha@example.com", site: "Your site", page: "Contact", details: DETAILS_SAMPLE } },
  // ---- The Studio's own emails (Settings → Project defaults → Studio), kept in the Studio's public/emails.json.
  studioSignin: { label: "Studio sign-in code", vars: [["studio", "your Studio's name"], ["email", "the address signing in"]], blocks: [["code", "the 6-digit code, large"]], subject: "Your sign-in code",
    std: "# Your sign-in code\n\nEnter this code to sign in to {studio}:\n\n{code}\n\n{muted:It works for 10 minutes. If you didn't ask for it, ignore this email.}", sample: { studio: "Picaffectz Studio", email: "you@example.com", code: "482 913" } },
  diyCode: { label: "DIY Studio: email code", vars: [["studio", "your Studio's name"], ["email", "the visitor's email"], ["code", "the code, as words (for the subject)"]], blocks: [["code", "the 6-digit code, large"]], subject: "{code} is your code for {studio}",
    std: "Your code to confirm this email address for {studio}:\n\n{code}\n\n{muted:It works for 10 minutes. If you didn't ask for it, ignore this email.}", sample: { studio: "Picaffectz", email: "asha@example.com", code: "482 913" } },
  diyRequest: { label: "New website request (to you)", vars: [["person", "the visitor's name"], ["email", "the visitor's email"], ["phone", "the visitor's phone"], ["name", "the website's name"], ["type", "the kind of website"], ["studio", "your Studio's name"]], blocks: [["details", "everything the visitor sent"]], subject: "New website request: {name} ({type})",
    std: "**{person}** designed a website on your DIY Studio page and wants to take it forward.\n\n{details}\n\n{muted:Open Projects → DIY Studio Query in your Studio to see the preview.}",
    sample: { person: "Asha Verma", email: "asha@example.com", phone: "98765 43210", name: "Asha's Bakery", type: "Restaurant & café", studio: "Picaffectz", details: "Name: Asha Verma\nPhone: 98765 43210\nEmail: asha@example.com\nType: Restaurant & café\nWebsite name: Asha's Bakery\nCity: Pune\nNote: Can we add online orders?" } },
  review: { label: "Design approval or comment", vars: [["who", "who answered"], ["action", "approved / asked for changes to / commented on"], ["project", "the project's name"], ["studio", "your Studio's name"]], blocks: [["note", "what they wrote"]], subject: "{who} {action} {project}",
    std: "# {who} {action} {project}\n\n{note}\n\n{muted:Open the project in your Studio → Share for approval to read it and reply.}", sample: { who: "Asha Verma", action: "asked for changes to", project: "Asha's Bakery", studio: "Picaffectz", note: "Please make the logo bigger and use our green." } },
  // ---- DIY Studio emails (Settings → Project defaults → DIY): to the customer and to you.
  diyReceipt: { label: "Request received", vars: [["person", "the customer's name"], ["name", "the website's name"], ["code", "the request number, like DIY_0012"], ["num", "the request number's digits"], ["type", "the kind of website"], ["studio", "your Studio's name"], ["link", "the tracking page's address"]], blocks: [["track", "a “Track my website” button"]], subject: "Your website request {code}: {name}",
    std: "Hi {person},\n\nThank you for designing **{name}** with {studio}. We have your request.\n\nYour request number: **{code}**\n\n{track}\n\n{muted:You can also open the DIY page, press Track my site and enter {num} with this email address. You'll see your design and where it has got to.}", sample: { person: "Asha Verma", name: "Asha's Bakery", code: "DIY_0012", num: "12", type: "Restaurant & café", studio: "Picaffectz", link: "https://example.com/track", track: "Track my website" } },
  diyPaid: { label: "Payment received", vars: [["name", "the website's name"], ["code", "the request number"], ["amount", "what they paid"], ["what", "what happens from now on"], ["studio", "your Studio's name"], ["admin", "the site's admin page address (Self edit)"], ["link", "the tracking page's address"]], blocks: [["admin", "a line with their admin page (Self edit only)"], ["track", "an “Open your tracking page” link"]], subject: "Payment received for {code}: {name}",
    std: "Thank you! We received **{amount}** for **{name}** ({code}). From now on {what}.\n\n{admin}\n\n{track}", sample: { name: "Asha's Bakery", code: "DIY_0012", amount: "₹4,999", what: "you edit it yourself", studio: "Picaffectz", admin: "https://example.com/admin", link: "https://example.com/track", track: "Open your tracking page", adminline: "" } },
  diyOnline: { label: "Website is online", vars: [["name", "the website's name"], ["code", "the request number"], ["url", "the website's address"], ["admin", "the admin page's address"], ["studio", "your Studio's name"]], blocks: [["adminnote", "how to edit it from the admin page"]], subject: "Your website is online: {name}",
    std: "Your website **{name}** is online at [{url}]({url}).\n\n{adminnote}\n\n— {studio}", sample: { name: "Asha's Bakery", code: "DIY_0012", url: "https://ashas.example.com", admin: "https://ashas.example.com/admin", studio: "Picaffectz", adminnote: "Edit it from your admin page: https://ashas.example.com/admin (sign in with this email)." } },
  diyApproved: { label: "Website approved", vars: [["name", "the website's name"], ["code", "the request number"], ["url", "the website's address"], ["studio", "your Studio's name"], ["link", "the tracking page's address"]], blocks: [["next", "what to do next"], ["track", "a button to the tracking page"]], subject: "{code}: your website is approved",
    std: "Good news: **{name}** is built and approved ({url}).\n\n{next}\n\n{track}", sample: { name: "Asha's Bakery", code: "DIY_0012", url: "https://ashas.example.com", studio: "Picaffectz", link: "https://example.com/track", next: "One last step: choose who edits it from now on, you or Picaffectz, on your tracking page.", track: "Choose and finish" } },
  diyReply: { label: "A reply about the website", vars: [["name", "the website's name"], ["code", "the request number"], ["studio", "your Studio's name"], ["link", "the tracking page's address"]], blocks: [["note", "what you wrote to them"], ["track", "an “Open your tracking page” link"]], subject: "{code}: a reply about your website",
    std: "About **{name}**:\n\n{note}\n\n{track}", sample: { name: "Asha's Bakery", code: "DIY_0012", studio: "Picaffectz", link: "https://example.com/track", note: "We have changed the opening hours as you asked.", track: "Open your tracking page" } },
  diyPaidOwner: { label: "Payment received (to you)", vars: [["name", "the website's name"], ["code", "the request number"], ["amount", "what they paid"], ["gateway", "the payment gateway"], ["plan", "Self edit, Assist or a switch"], ["email", "the customer's email"], ["payment", "the payment id"], ["result", "what the payment means"]], blocks: [], subject: "{code} paid: {amount} ({plan})",
    std: "**{name}** ({code}) paid **{amount}** through {gateway}: {result}\n\n{muted:{email} · payment {payment}}", sample: { name: "Asha's Bakery", code: "DIY_0012", amount: "₹4,999", gateway: "Razorpay", plan: "Self edit", email: "asha@example.com", payment: "pay_Abc123", result: "the customer edits it themselves." } },
  diyMore: { label: "More change requests bought (to you)", vars: [["name", "the website's name"], ["code", "the request number"], ["amount", "what they paid"], ["gateway", "the payment gateway"], ["count", "how many change requests"]], blocks: [], subject: "{code} bought {count} more change requests: {amount}",
    std: "**{name}** ({code}) paid **{amount}** through {gateway} for {count} more change requests.", sample: { name: "Asha's Bakery", code: "DIY_0012", amount: "₹999", gateway: "Razorpay", count: "3" } },
  diyOnlineOwner: { label: "Website went online by itself (to you)", vars: [["name", "the website's name"], ["code", "the request number"], ["url", "the website's address"]], blocks: [], subject: "{code} is online by itself: {name}",
    std: "**{name}** ({code}, self edit) was built and published by itself at [{url}]({url}). It's now a project in your Studio.", sample: { name: "Asha's Bakery", code: "DIY_0012", url: "https://ashas.example.com" } },
  diyReleased: { label: "Submitted for release (to you)", vars: [["name", "the website's name"], ["code", "the request number"], ["email", "the customer's email"], ["url", "the website's address"]], blocks: [], subject: "{code} submitted for release: {name}",
    std: "{name} ({code}, {email}) submitted their website for release: {url}", sample: { name: "Asha's Bakery", code: "DIY_0012", email: "asha@example.com", url: "https://ashas.example.com" } },
  diyChange: { label: "Change request (to you)", vars: [["name", "the website's name"], ["code", "the request number"], ["email", "the customer's email"], ["n", "which request this is"], ["max", "how many they may send"], ["left", "how many are left"], ["files", "how many files came with it"]], blocks: [["note", "what they asked for"]], subject: "{code}: change request {n} of {max} ({name})",
    std: "**{name}** ({code}, {email}) asks:\n\n{note}\n\n{muted:{left} requests left. Reply from the project: Publish & tools → DIY settings.}", sample: { name: "Asha's Bakery", code: "DIY_0012", email: "asha@example.com", n: "1", max: "3", left: "2", files: "0", note: "Please change the phone number on the contact page." } },
  diyContent: { label: "Content sent (to you)", vars: [["name", "the website's name"], ["code", "the request number"], ["email", "the customer's email"], ["files", "how many files"], ["names", "the file names"], ["days", "how long the files are kept"]], blocks: [["note", "their notes"]], subject: "{code}: sent their content ({name})",
    std: "**{name}** ({code}, {email}) sent their content for the website: {files} files ({names}). The files are kept for {days} days.\n\n{note}\n\n{muted:See it on the project's card in your Studio: Client details.}", sample: { name: "Asha's Bakery", code: "DIY_0012", email: "asha@example.com", files: "2", names: "menu.pdf, logo.png", days: "30", note: "Here is everything for the site." } },
  diyRefund: { label: "Refund made (to you)", vars: [["staff", "who made the refund"], ["amount", "the amount refunded"], ["customer", "the customer's name"], ["code", "the request number"], ["what", "what the payment was for"], ["gateway", "the payment gateway"], ["refundId", "the gateway's refund id"], ["status", "the refund's status"]], blocks: [], subject: "{code} refunded {amount} through {gateway}",
    std: "{staff} refunded **{amount}** of {customer}'s payment ({code}, {what}) through {gateway}. Refund id: {refundId} ({status}). It goes back to where the money came from, usually within 5–7 working days.", sample: { staff: "you@example.com", amount: "₹4,999", customer: "Asha Verma", code: "DIY_0012", what: "Self edit", gateway: "Razorpay", refundId: "rfnd_Abc123", status: "processed" } },
  diyWaiting: { label: "Waiting for the hosting account (to you)", vars: [["name", "the website's name"], ["code", "the request number"]], blocks: [], subject: "{code} is waiting: self-edit account not connected",
    std: "{name} ({code}) is paid for self edit, but it can't be put online by itself: the Studio's database keeps no token for the self-edit websites' Cloudflare account (Client Shared Picaffectz). Keep that account's token in Settings → Hostings → Publish from any device; the customer's tracking page then finishes it.", sample: { name: "Asha's Bakery", code: "DIY_0012" } },
};
// ---- The DIY emails' standard layout: the Studio's logo and name, a heading, the text, and a blue footer bar. Written as HTML
// so the editor opens with the whole design to change; the colours and sizes can be edited there.
const dP = (t: string) => `<p style="margin:0 0 18px;font-size:18px;line-height:1.55;color:#444">${t}</p>`;
const dM = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#777">${t}</p>`;
const dPill = (t: string, size = 40, gap = 12) => `<div style="background:#3b3a78;color:#e8e8e8;border-radius:10px;text-align:center;padding:26px 12px;margin:22px 0;font:700 ${size}px/1.1 Consolas,Menlo,ui-monospace,monospace;letter-spacing:${gap}px">${t}</div>`;
const dFrame = (heading: string, ...parts: string[]) => `<!doctype html>
<html><body style="margin:0;padding:0;background:#dfdfdf">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#dfdfdf;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#e4e4e4;border-radius:16px;overflow:hidden;font-family:'Segoe UI',system-ui,Arial,sans-serif;color:#222">
<tr><td style="padding:36px 44px 0"><div style="text-align:center">{logo}</div><div style="margin-top:18px;font-size:20px;font-weight:700">{studio}</div></td></tr>
<tr><td style="padding:14px 44px 36px"><h1 style="margin:18px 0 14px;font-size:30px;line-height:1.2;font-weight:700">${heading}</h1>
${parts.join("\n")}
</td></tr>
<tr><td style="background:#3d78b4;padding:26px 24px;text-align:center;color:#e6eefa;font-size:16px;line-height:1.55">Sent automatically by {studio} • Powered by Picaffectz Studio<br>Please do not reply to this email</td></tr>
</table></td></tr></table></body></html>`;
const DIY_LAYOUT: Record<string, string> = {
  diyCode: dFrame("Confirm your email", dP("Enter this code to confirm this email address for <b>{studio}</b>:"), dPill("{code}"), dM("It works for 10 minutes. If you didn't ask for it, ignore this email.")),
  diyReceipt: dFrame("We have your request", dP("Hi {person}, thank you for designing <b>{name}</b> with {studio}. We have your request."), dM("Your request number"), dPill("{code}", 34, 4), "{track}", dM("You can also open the DIY page, press Track my site and enter {num} with this email address. You'll see your design and where it has got to.")),
  diyPaid: dFrame("Payment received", dP("Thank you! We received <b>{amount}</b> for <b>{name}</b> ({code}). From now on {what}."), "{admin}", "{track}"),
  diyOnline: dFrame("Your website is online", dP("<b>{name}</b> is online at <a href=\"{url}\" style=\"color:#2b5fae\">{url}</a>."), "{adminnote}", dM("— {studio}")),
  diyApproved: dFrame("Your website is approved", dP("Good news: <b>{name}</b> is built and approved ({url})."), "{next}", "{track}"),
  diyReply: dFrame("A reply about your website", dP("About <b>{name}</b>:"), "{note}", "{track}"),
  diyRequest: dFrame("New website request", dP("<b>{person}</b> designed a website on your DIY Studio page and wants to take it forward."), "{details}", dM("Open Projects → DIY Studio Query in your Studio to see the preview.")),
  diyPaidOwner: dFrame("Payment received", dP("<b>{name}</b> ({code}) paid <b>{amount}</b> through {gateway}: {result}"), dM("{email} · payment {payment}")),
  diyMore: dFrame("More change requests bought", dP("<b>{name}</b> ({code}) paid <b>{amount}</b> through {gateway} for {count} more change requests.")),
  diyOnlineOwner: dFrame("A website went online by itself", dP("<b>{name}</b> ({code}, self edit) was built and published by itself at <a href=\"{url}\" style=\"color:#2b5fae\">{url}</a>. It's now a project in your Studio.")),
  diyReleased: dFrame("Submitted for release", dP("<b>{name}</b> ({code}, {email}) submitted their website for release: <a href=\"{url}\" style=\"color:#2b5fae\">{url}</a>")),
  diyChange: dFrame("Change request {n} of {max}", dP("<b>{name}</b> ({code}, {email}) asks:"), "{note}", dM("{left} requests left. Reply from the project: Publish &amp; tools → DIY settings.")),
  diyContent: dFrame("Content received", dP("<b>{name}</b> ({code}, {email}) sent their content for the website: {files} files ({names}). The files are kept for {days} days."), "{note}", dM("See it on the project's card in your Studio: Client details.")),
  diyRefund: dFrame("Refund made", dP("{staff} refunded <b>{amount}</b> of {customer}'s payment ({code}, {what}) through {gateway}."), dM("Refund id: {refundId} ({status}). It goes back to where the money came from, usually within 5–7 working days.")),
  diyWaiting: dFrame("Waiting for the hosting account", dP("<b>{name}</b> ({code}) is paid for self edit, but it can't be put online by itself: the Studio's database keeps no token for the self-edit websites' Cloudflare account (Client Shared Picaffectz)."), dM("Keep that account's token in Settings → Hostings → Publish from any device; the customer's tracking page then finishes it.")),
};
for (const [k, std] of Object.entries(DIY_LAYOUT)) { const K = MAIL_KINDS[k]; K.std = std; K.diy = true; K.blocks = [...K.blocks.filter(([b]) => b !== "logo"), ["logo", "your Studio's logo"]]; }
/** The Studio's own emails, and where each is kept inside public/emails.json. */
export type StudioMail = { kind: string; key: string; note: string; /** Which tab of Project defaults holds it. */ group: "studio" | "diy"; /** Who gets it. */ to: "customer" | "you" };
export const STUDIO_MAILS: StudioMail[] = [
  { kind: "studioSignin", key: "signin", group: "studio", to: "you", note: "Sent to you and your team when signing in to this Studio." },
  { kind: "review", key: "review", group: "studio", to: "you", note: "Sent to the person who shared a design for approval, when the client approves, asks for changes or comments." },
  { kind: "diyCode", key: "diyCode", group: "diy", to: "customer", note: "Sent to a visitor on DIY Studio to confirm their email address." },
  { kind: "diyReceipt", key: "diyReceipt", group: "diy", to: "customer", note: "Sent to the customer when they send their design: their request number and a link to track it." },
  { kind: "diyPaid", key: "diyPaid", group: "diy", to: "customer", note: "Sent to the customer when their payment (Self edit, Assist or a switch) comes through." },
  { kind: "diyOnline", key: "diyOnline", group: "diy", to: "customer", note: "Sent to the customer when their Self edit website has been built and is online." },
  { kind: "diyApproved", key: "diyApproved", group: "diy", to: "customer", note: "Sent to the customer when you mark their website approved." },
  { kind: "diyReply", key: "diyReply", group: "diy", to: "customer", note: "Sent to the customer when you reply to them from the project." },
  { kind: "diyRequest", key: "diyRequest", group: "diy", to: "you", note: "Sent to you (the Studio's owners) when a visitor sends a design from DIY Studio." },
  { kind: "diyPaidOwner", key: "diyPaidOwner", group: "diy", to: "you", note: "Sent to you when a DIY customer pays." },
  { kind: "diyMore", key: "diyMore", group: "diy", to: "you", note: "Sent to you when a customer buys more change requests." },
  { kind: "diyOnlineOwner", key: "diyOnlineOwner", group: "diy", to: "you", note: "Sent to you when a Self edit website goes online by itself." },
  { kind: "diyReleased", key: "diyReleased", group: "diy", to: "you", note: "Sent to you when a customer submits their website for release." },
  { kind: "diyChange", key: "diyChange", group: "diy", to: "you", note: "Sent to you when a customer sends a change request." },
  { kind: "diyContent", key: "diyContent", group: "diy", to: "you", note: "Sent to you when a customer sends their content (documents and notes)." },
  { kind: "diyRefund", key: "diyRefund", group: "diy", to: "you", note: "Sent to you when a payment is refunded from Customer Insights." },
  { kind: "diyWaiting", key: "diyWaiting", group: "diy", to: "you", note: "Sent to you when a paid Self edit website can't go online because the hosting account has no token yet." },
];
/** A "From email" typed in a template box: an address, or Name <address>. */
export const fromOk = (x: string) => { const t = String(x || "").trim(); return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(t) || /^[^<>@,;]{1,80}<[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+>$/.test(t); };
/** The longest template kept or sent. */
export const MAIL_TPL_MAX = 60000;

const esc = (x: string) => String(x).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]!));
const URL = "((?:https?:\\/\\/|mailto:)[^\\s)<>\"]+)";
/** One line's marks → HTML (the text is already escaped and filled in). */
function inline(h: string): string {
  return h
    .replace(/`([^`\n]+)`/g, '<code style="font:13px ui-monospace,Menlo,Consolas,monospace;background:#f1f2f5;border-radius:4px;padding:1px 5px">$1</code>')
    .replace(new RegExp("\\[\\[([^\\]\\n]+)\\]\\]\\(" + URL + "\\)", "g"), '<a href="$2" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600">$1</a>')
    .replace(new RegExp("\\[([^\\]\\n]+)\\]\\(" + URL + "\\)", "g"), '<a href="$2" style="color:#2456d6">$1</a>')
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/__([^_\n]+)__/g, "<u>$1</u>").replace(/~~([^~\n]+)~~/g, "<s>$1</s>").replace(/==([^=\n]+)==/g, '<mark style="background:#fff3a3;padding:0 2px">$1</mark>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>")
    .replace(/\{(small|muted|big):([^{}]*)\}/g, (_m, k, t) => `<span style="${k === "big" ? "font-size:19px;font-weight:600" : k === "small" ? "font-size:13px" : "font-size:13px;color:#667"}">${t}</span>`);
}
/** A plain "Label: value" list or a bullet list as the email draws it (for the preview and the test email). */
export function sampleBlock(text: string): string {
  const rows = text.split("\n").map((l) => { const i = l.indexOf(": "); return i > 0 ? `<tr><td style="padding:6px 14px 6px 0;color:#667;vertical-align:top;white-space:nowrap">${esc(l.slice(0, i))}</td><td style="padding:6px 0">${esc(l.slice(i + 2))}</td></tr>` : ""; }).join("");
  return rows ? `<table style="border-collapse:collapse;margin:0 0 14px">${rows}</table>` : `<p style="margin:0 0 12px">${esc(text).replace(/\n/g, "<br>")}</p>`;
}
export const codeBlock = (code: string) => `<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:0 0 14px">${esc(code)}</p>`;
/** The Studio's logo as an email's picture (the address must be a public one; the preview may use a data: one). */
export const logoImg = (src: string) => src ? `<img src="${esc(src)}" alt="" width="64" style="display:block;margin:0 auto;width:64px;max-width:64px;height:auto;border:0">` : "";
const LOGO_SAMPLE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M14 6l24 8v28l-24-8z" fill="#3b3a78"/><path d="M28 24l24 6v28L28 50z" fill="#3d78b4"/></svg>');
/** The made-up blocks of a kind of email, drawn. */
export function sampleBlocks(kind: string, logo?: string): Record<string, string> {
  const K = MAIL_KINDS[kind], o: Record<string, string> = {}; if (!K) return o;
  for (const [b] of K.blocks) o[b] = b === "code" ? codeBlock(K.sample.code || "000 000") : b === "logo" ? logoImg(logo || LOGO_SAMPLE) : b === "track" ? `<p style="margin:0 0 18px"><a href="#" style="display:inline-block;background:#3b3a78;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">${esc(K.sample.track || "Open")}</a></p>` : sampleBlock(K.sample[b] || "");
  return o;
}
/** Template → the email's inner HTML. `vars` are plain words (escaped here); `blocks` are ready HTML, placed where a line holds only {block}. */
export function mailMarkup(src: string, vars: Record<string, string>, blocks: Record<string, string> = {}): string {
  const fillLine = (s: string) => esc(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? esc(vars[k]).replace(/\n/g, "<br>") : m));
  const out: string[] = []; let para: string[] = [], list: string[] = [];
  const flush = () => {
    if (para.length) { out.push(`<p style="margin:0 0 12px">${para.join("<br>")}</p>`); para = []; }
    if (list.length) { out.push(`<ul style="margin:0 0 12px;padding-left:20px;list-style:disc">${list.map((x) => `<li style="margin:0 0 4px">${x}</li>`).join("")}</ul>`); list = []; }
  };
  for (const raw of String(src || "").slice(0, MAIL_TPL_MAX).replace(/\r/g, "").split("\n")) {
    const l = raw.trim(); let m: RegExpExecArray | null;
    if (!l) { flush(); continue; }
    if ((m = /^\{(\w+)\}$/.exec(l)) && m[1] in blocks) { flush(); out.push(blocks[m[1]]); continue; }
    if (/^-{3,}$/.test(l)) { flush(); out.push('<hr style="border:0;border-top:1px solid #dde0e6;margin:16px 0">'); continue; }
    if ((m = /^(#{1,3})\s+(.+)$/.exec(l))) { flush(); const n = m[1].length; out.push(`<h${n + 1} style="margin:0 0 12px;font-size:${n === 1 ? 20 : n === 2 ? 17 : 15}px">${inline(fillLine(m[2]))}</h${n + 1}>`); continue; }
    if ((m = /^>\s?(.*)$/.exec(l))) { flush(); out.push(`<blockquote style="margin:0 0 12px;padding:2px 0 2px 12px;border-left:3px solid #c9ced8;color:#445">${inline(fillLine(m[1]))}</blockquote>`); continue; }
    if ((m = /^[-•]\s+(.+)$/.exec(l))) { if (para.length) flush(); list.push(inline(fillLine(m[1]))); continue; }
    if (list.length) flush();
    para.push(inline(fillLine(l)));
  }
  flush();
  return out.join("");
}
/** The template of a kind inside a site's emails, or "" (kind may be "status.ready"). */
export function tplOf(emails: any, kind: string): string {
  let o = emails; for (const k of kind.split(".")) o = o && typeof o === "object" ? o[k] : undefined;
  return o && typeof o === "object" && typeof o.tpl === "string" && o.tpl.trim() ? o.tpl.slice(0, MAIL_TPL_MAX) : "";
}

/** A template written as HTML (an email built elsewhere, pasted in) and not in the light markup: it starts with a tag. */
export const mailIsHtml = (src: string) => /^\s*<(!doctype\b|!--|[a-z][a-z0-9]*[\s>\/])/i.test(String(src || ""));
/** HTML template → the email's HTML. The words in curly brackets are filled in anywhere ({code} as plain text, so the
 *  template styles it; blocks like {items} as the site draws them). Scripts and on-click code are taken out. */
export function mailHtml(src: string, vars: Record<string, string>, blocks: Record<string, string> = {}): string {
  return String(src || "").slice(0, MAIL_TPL_MAX)
    .replace(/<script\b[\s\S]*?(<\/script\s*>|$)/gi, "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|src|action)\s*=\s*(["']?)\s*javascript:[^"'\s>]*/gi, "$1=$2#")
    .replace(/\{(\w+)\}/g, (m, k) => (k !== "code" && k in blocks ? blocks[k] : k in vars ? esc(vars[k]).replace(/\n/g, "<br>") : m));
}
/** The whole email for a template of either kind. A complete HTML page is sent as it is; anything else sits in the site's standard frame (`wrap`). */
export function mailEmail(src: string, vars: Record<string, string>, blocks: Record<string, string>, wrap: (inner: string) => string): string {
  if (!mailIsHtml(src)) return wrap(mailMarkup(src, vars, blocks));
  const h = mailHtml(src, vars, blocks);
  return /<(html|body)\b/i.test(h) ? h : wrap(h);
}
