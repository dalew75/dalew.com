import Script from 'next/script';

// GA4 only when NEXT_PUBLIC_GA_MEASUREMENT_ID is set at build time (G-XXXXXXX). Unset: no script, nothing leaves the
// page. Page views come from GA4 Enhanced Measurement. Named events come from data-ga="<event>" on links:
// generate_lead (contact links) and select_content (social profiles). The owner opts out once per browser by
// opening any page with ?owner=1; admin visits (dw_ui cookie, set by an admin link) are skipped too.
export default function Analytics() {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return null;
  return (
    <Script id="ga4" strategy="afterInteractive">
      {`(function(){
  try { if (new URLSearchParams(location.search).has('owner')) localStorage.setItem('dalew-owner','1'); } catch (e) {}
  try { if (localStorage.getItem('dalew-owner')) return; } catch (e) {}
  if (/(?:^|;\\s*)dw_ui=1/.test(document.cookie)) return;
  var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=${id}';
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || []; function gtag(){ dataLayer.push(arguments); } window.gtag = gtag;
  gtag('js', new Date()); gtag('config', '${id}');
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-ga]'); if (!a) return;
    gtag('event', a.getAttribute('data-ga'), { content_type: a.getAttribute('data-ga-type') || 'link', item_id: a.getAttribute('data-ga-id') || '' });
  });
})();`}
    </Script>
  );
}
