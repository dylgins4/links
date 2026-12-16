/* PostHog analytics for smartevguides.com.
   One file for every page: change the token/region here only.
   Named "ph.js" (not "analytics.js") so ad-blocker filename rules don't skip it. */
(function () {
  var POSTHOG_TOKEN = 'phc_ndCsDfYBxsdA5fgvrydw4b3Z57qdQ4MS4ZjHmqGB7QqZ';          // Project settings → Project token (safe to be public)
  var POSTHOG_HOST  = 'https://us.i.posthog.com';  // EU projects: 'https://eu.i.posthog.com'

  // Don't track local previews or an unconfigured token.
  if (POSTHOG_TOKEN.indexOf('REPLACE') !== -1) return;
  if (location.protocol !== 'https:' || !['www.smartevguides.com', 'smartevguides.com'].includes(location.hostname)) return;

  const page = location.pathname.replace(/\.html$/, '').replace(/^\/index$/, '/');
  const isOrderPage = page === '/pay';
  // Only keep analytics fields needed to group visits and named order actions.
  const orderFields = new Set([
    'token', '$session_id', '$window_id', '$device_id', 'distinct_id', '$host', '$pathname',
    '$device_type', '$browser', '$os', '$screen_width', '$screen_height', '$lib',
    '$lib_version', '$process_person_profile', '$is_identified', '$insert_id',
    'device_band', 'status', 'prefilled', 'location', 'section', 'section_order'
  ]);
  function cleanUrls(props) {
    if (!props) return;
    for (const key of Object.keys(props)) {
      if (typeof props[key] !== 'string' || !/(url|referrer|href)$/i.test(key)) continue;
      // Don't carry query strings or fragments into another page's session metadata.
      props[key] = props[key].split(/[?#]/, 1)[0];
    }
  }

  // Official PostHog loader stub (posthog.com/docs/libraries/js)
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  posthog.init(POSTHOG_TOKEN, {
    api_host: POSTHOG_HOST,
    defaults: '2026-08-30',
    secure_cookie: true,
    autocapture: !isOrderPage,
    disable_session_recording: isOrderPage,
    before_send: function (event) {
      if (!event) return event;
      const props = event.properties || (event.properties = {});
      if (isOrderPage) {
        for (const key of Object.keys(props)) {
          if (!orderFields.has(key)) delete props[key];
        }
        delete event.$set;
        delete event.$set_once;
        props.$current_url = location.origin + location.pathname;
      } else {
        [props, props.$set, props.$set_once, event.$set, event.$set_once].forEach(cleanUrls);
      }
      props.site_page = page;
      if (window.__seg_campaign) {
        props.campaign = window.__seg_campaign;
        if (props.$current_url) props.$current_url += '?c=' + encodeURIComponent(props.campaign);
        props.landing = 'get';
        props.variant = 'download_first';
      } else {
        // Ignore legacy persistent campaign properties on other pages.
        delete props.campaign;
        delete props.landing;
      }
      return event;
    },
    person_profiles: 'identified_only'
  });

  document.dispatchEvent(new Event('site-analytics-ready'));

  // Named actions remain available on the order page without generic click capture.
  function where(el) {
    var s = el.closest('section[id], header, nav, footer');
    if (!s) return 'page';
    return s.id || s.tagName.toLowerCase();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.href, text = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    var props = { link_text: text, link_url: href, location: where(a) };

    if (isOrderPage) {
      if (a.protocol === 'mailto:') posthog.capture('email_click', { location: props.location });
      return;
    }
    if (a.closest('#stores, #repeat')) {
      props.location = a.closest('#repeat') ? 'repeat' : a.id === 'main-btn' ? 'primary' : 'alternative';
      props.seconds_to_click = Math.round(performance.now() / 100) / 10;
    }
    if (a.closest('.site-head')) posthog.capture('navigation_click', {destination: a.classList.contains('site-download') ? '/#get' : a.pathname});
    if (/apps\.apple\.com/.test(href)) {
      props.store = 'ios';     posthog.capture('app_store_click', props);
    } else if (/play\.google\.com/.test(href)) {
      props.store = 'android'; posthog.capture('app_store_click', props);
    } else if (/^mailto:/i.test(href)) {
      var m = href.match(/[?&]subject=([^&]*)/i);
      delete props.link_url;
      props.subject = m ? decodeURIComponent(m[1]) : '';
      posthog.capture('email_click', props);
    } else if (/docs\.google\.com\/forms/.test(href)) {
      posthog.capture('android_signup_form_click', props);
    } else if (a.hostname && a.hostname !== location.hostname) {
      props.domain = a.hostname; posthog.capture('outbound_click', props);
    }
  }, true);

  /* section_viewed: once per section per page view, when its top reaches mid-screen.
     Gives a drop-off funnel: top → how → features → departments → partners. */
  function watchSections() {
    if (!('IntersectionObserver' in window)) return;
    var shots = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.intersectionRatio < 0.5) return;
        shots.unobserve(en.target);
        posthog.capture('screenshot_visible', {
          screenshot: en.target.getAttribute('src').split('/').pop(),
          location: where(en.target)
        });
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('#preview img, #gal img, .shot img, #lookup img, #overview img').forEach(function (img) {
      shots.observe(img);
    });
    var secs = document.querySelectorAll('section[id]');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        posthog.capture('section_viewed', {
          section: en.target.id,
          section_order: Array.prototype.indexOf.call(secs, en.target) + 1
        });
      });
    }, { rootMargin: '0px 0px -50% 0px' });
    secs.forEach(function (s) { io.observe(s); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchSections);
  else watchSections();
})();
