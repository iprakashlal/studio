// The CMS that ships inside every exported website (admin.html + cms/admin.js).
// It uses the same editor and preview as the Studio, and saves by committing to the site's own repository.

import { createRoot } from "react-dom/client";
import "../index.css";
import { ConfirmHost, ToastHost } from "../ui/kit";
import { SiteAdmin } from "./SiteAdmin";
import { setLayoutOverride } from "../lib/brand";
import { startAutoContrast } from "../lib/autocontrast";

// Every site admin is flat (Material-style); its own colours (Admin page colours) still apply.
setLayoutOverride("material");

// On a phone, pulling down at the top of the admin (or of the site in its preview) must scroll, never refresh the page:
// the browser's pull-to-refresh reloaded the whole admin whenever the preview was scrolled back up.
document.documentElement.style.overscrollBehaviorY = "contain";
document.body.style.overscrollBehaviorY = "contain";

// Dark text on a dark panel (or light on light, as Admin page colours can give) is switched to a readable colour by itself.
startAutoContrast();

createRoot(document.getElementById("root")!).render(
  <ToastHost>
    <ConfirmHost>
      <SiteAdmin />
    </ConfirmHost>
  </ToastHost>,
);
