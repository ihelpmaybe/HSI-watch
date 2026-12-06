import { useEffect } from "react";

const FOOTER_JS = "https://ihelpmaybe.github.io/footer.js";

/** Shared hub footer links. */
export function DonateFoot() {
  useEffect(() => {
    const w = window as Window & { ihmbFooter?: { refresh?: () => void } };
    if (document.getElementById("ihmb-footer-script")) {
      w.ihmbFooter?.refresh?.();
      return;
    }
    const s = document.createElement("script");
    s.id = "ihmb-footer-script";
    s.src = FOOTER_JS;
    s.defer = true;
    document.body.appendChild(s);
  }, []);

  return (
    <div className="donate-foot">
      <p className="donate-foot-note">Unofficial · watch-only · not financial advice</p>
      <div id="ihmb-footer" data-ihmb-site="hsi-watch" />
    </div>
  );
}
