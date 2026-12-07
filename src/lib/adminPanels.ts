// The extra panels each admin adds to its menu, besides the template's sections: by name and heading only, for
// Project defaults → Site Studio Menu, which arranges them. Keep these in step with the panels in
// src/pages/ProjectView.tsx (Studio) and src/site-admin/SiteAdmin.tsx (the site's own admin page).
export type PanelInfo = { id: string; label: string; group: string; desc: string };

const p = (id: string, label: string, group: string): PanelInfo => ({ id, label, group, desc: "" });
const shopLike = (k: string) => k === "store" || k === "restaurant";
const enquiries = (k: string) => (k === "business" || k === "restaurant" || k === "events" ? [p("enquiries", k === "events" ? "Registrations & messages" : "Enquiries", "Forms & records")] : []);
const selling = (k: string) => (shopLike(k) ? [p("purchased", "Purchased orders", "Selling"), p("inventory", "Inventory", "Forms & records"), p("recovery", "Abandoned carts", "Selling"), p("reviews", "Reviews", "Forms & records"), p("customer-data", "Customer Data", "Forms & records")] : []);
const warranty = (k: string) => (k === "store" || k === "business" ? [p("warranty-records", "Warranty records", "Forms & records")] : []);
const connLabel = (k: string) => (k === "portfolio" ? "Email (Resend)" : k === "restaurant" ? "Restaurant backend" : k === "store" ? "Couriers, WhatsApp & SMS" : "WhatsApp & SMS");

/** The Studio's editor (a project in the Studio). */
export function studioPanels(k: string): PanelInfo[] {
  return [...enquiries(k), ...selling(k), p("connections", connLabel(k), k === "restaurant" ? "Selling" : "Forms & records"), ...warranty(k),
    p("tools", "Publish & tools", "Publish & tools"), p("backup", "Backup & reset", "Project")];
}
/** A site's own admin page (on the Studio's database, signed in: everything it can show). */
export function sitePanels(k: string): PanelInfo[] {
  return [p("analytics", "Analytics", "Insights"), ...enquiries(k), p("connections", connLabel(k), "Advanced configuration"), ...selling(k), ...warranty(k),
    p("domain", "Your domain", "Settings"), p("people", "Role Management", "Settings"), ...(k === "portfolio" ? [] : [p("backup", "Backup & reset", "Settings")]),
    p("help", "Help", "Settings"), p("account", "Account", "Settings")];
}
