// A local preview can be opened directly from disk. Carry its theme between files.
(() => {
  const root = document.documentElement;
  const key = 'lynx-portfolio-theme';
  const onDisk = location.protocol === 'file:';
  const chosen = new URL(location.href).searchParams.get('theme');
  let theme = chosen;
  if (!onDisk) {
    try { theme = localStorage.getItem(key) || theme; } catch {}
  }
  root.classList.remove('js-off');
  root.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  window.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.toggle');
    function refresh() {
      const dark = root.dataset.theme === 'dark';
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-label', button.title);
      for (const source of document.querySelectorAll('source[data-dark]')) {
        source.dataset.light ||= source.srcset;
        source.srcset = dark ? source.dataset.dark : source.dataset.light;
      }
      if (onDisk) for (const link of document.querySelectorAll('a[data-page]')) {
        const address = new URL(link.href);
        if (dark) address.searchParams.set('theme','dark');
        else address.searchParams.delete('theme');
        link.href = address.href;
      }
    }
    refresh();
    button.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      if (!onDisk) {
        try {localStorage.setItem(key,root.dataset.theme);} catch {}
      }
      refresh();
    });
    // Show as many complete sentences as fit in two lines, including the toggle.
    for (const intro of document.querySelectorAll('.institution .overview')) {
      const details = intro.querySelector('span');
      if (!details) continue;
      const context = details.querySelector('.overview-context');
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'overview-toggle';
      toggle.setAttribute('aria-controls', details.id);
      toggle.setAttribute('aria-describedby', intro.closest('.institution').getAttribute('aria-labelledby')
        + ' ' + intro.closest('.group').getAttribute('aria-labelledby'));
      intro.append(toggle);
      let expanded = false;
      function display() {
        details.hidden = !expanded;
        toggle.textContent = expanded ? 'View less' : 'View more';
        toggle.setAttribute('aria-expanded', String(expanded));
      }
      toggle.addEventListener('click', () => {
        expanded = !expanded;
        display();
      });
      let width;
      function fit() {
        if (width === intro.clientWidth) return;
        width = intro.clientWidth;
        toggle.hidden = true;
        details.hidden = false;
        // The inline button can add a couple of pixels to the second line.
        const limit = 2.5 * parseFloat(getComputedStyle(intro).lineHeight);
        if (intro.scrollHeight <= limit) return;
        toggle.hidden = false;
        if (context) {
          details.before(context);
          details.hidden = true;
          toggle.textContent = 'View more';
          if (intro.scrollHeight > limit) details.prepend(context);
        }
        display();
      }
      fit();
      new ResizeObserver(fit).observe(intro);
    }
    // Keep all projects in the document so the timeline can still list every year.
    for (const section of document.querySelectorAll('.institution')) {
      const visibleCount = section.closest('#courses') ? 1 : 2;
      const extra = [...section.querySelectorAll(':scope > .project')].slice(visibleCount);
      if (!extra.length) continue;
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'projects-toggle';
      toggle.setAttribute('aria-controls', extra.map(card => card.id).join(' '));
      toggle.setAttribute('aria-describedby', section.getAttribute('aria-labelledby')
        + ' ' + section.closest('.group').getAttribute('aria-labelledby'));
      extra[0].before(toggle);

      function showProjects(open) {
        for (const card of extra) card.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? 'View less' : 'View more (' + extra.length + ')';
      }
      toggle.addEventListener('click', () => {
        const open = extra[0].hidden;
        showProjects(open);
        const expanded = {...history.state?.expandedProjects, [section.id]:open};
        history.replaceState({...history.state, expandedProjects:expanded}, '');
      });

      // A project page links back to its own row, which may be below the fold.
      function revealTarget() {
        const target = document.getElementById(location.hash.slice(1));
        if (!target || !extra.some(card => card.contains(target))) return;
        showProjects(true);
        target.scrollIntoView();
      }
      showProjects(history.state?.expandedProjects?.[section.id] === true);
      revealTarget();
      window.addEventListener('hashchange', revealTarget);
    }
    const motionToggle = document.querySelector('.seat-cover .motion-toggle');
    if (motionToggle) {
      const still = document.querySelector('.picture.seat source[media]');
      const preference = matchMedia(still.media);
      function displayStill(stopped) {
        still.media = stopped ? 'all' : 'not all';
        const label = stopped ? 'Play seat animation' : 'Stop seat animation';
        motionToggle.classList.toggle('stopped', stopped);
        motionToggle.setAttribute('aria-label', label);
        motionToggle.title = label;
      }
      displayStill(preference.matches);
      motionToggle.hidden = false;
      preference.addEventListener('change', event => displayStill(event.matches));
      motionToggle.addEventListener('click', () => displayStill(still.media !== 'all'));
    }
    // Keep the poster until a preview is on screen. A manual pause persists
    // when a visitor scrolls away and returns.
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const covers = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) covers.get(entry.target)(entry.intersectionRatio >= 0.2);
    }, {threshold: 0.2});
    for (const preview of document.querySelectorAll('.preview')) {
      const card = preview.closest('.project');
      const toggle = card.querySelector('.motion-toggle');
      const name = card.querySelector('h4').textContent;
      let enabled = !reduceMotion.matches;
      let visible = false;
      function syncPreview() {
        if (visible && enabled && !document.hidden) {
          preview.play().catch(error => {
            if (error.name === 'AbortError') return;
            enabled = false;
            updateControl();
          });
        } else {
          preview.pause();
        }
      }
      function updateControl() {
        const label = (enabled ? 'Pause' : 'Play') + ' preview for ' + name;
        toggle.classList.toggle('stopped', !enabled);
        toggle.setAttribute('aria-label', label);
        toggle.title = label;
      }
      function setEnabled(value) {
        enabled = value;
        updateControl();
        syncPreview();
      }
      toggle.hidden = false;
      updateControl();
      toggle.addEventListener('click', () => setEnabled(!enabled));
      reduceMotion.addEventListener('change', event => setEnabled(!event.matches));
      document.addEventListener('visibilitychange', syncPreview);
      covers.set(preview, inView => { visible = inView; syncPreview(); });
      observer.observe(preview);
    }
    // File previews have no HTTP referrer. Keep the YouTube link when
    // there is no local copy, and embed on demand when served over HTTP.
    for (const film of document.querySelectorAll('.film-link')) {
      if (onDisk && !film.dataset.file) continue;
      film.setAttribute('aria-label', 'Play ' + film.dataset.title);
      film.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const player = document.createElement(onDisk ? 'video' : 'iframe');
        player.title = film.dataset.title;
        if (onDisk) {
          player.className = 'demo';
          player.controls = player.playsInline = true;
          player.poster = film.querySelector('img').src;
          player.src = film.dataset.file;
        } else {
          const videoId = new URL(film.href).searchParams.get('v');
          player.referrerPolicy = 'strict-origin-when-cross-origin';
          player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
          player.src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1&playsinline=1';
        }
        film.replaceWith(player);
        player.focus();
        if (onDisk) player.play().catch(() => { /* Native controls remain available. */ });
      });
    }
    for (const chapter of document.querySelectorAll('.chapters button[data-start]')) {
      const player = document.getElementById(chapter.getAttribute('aria-controls'));
      chapter.addEventListener('click', () => {
        player.currentTime = Number(chapter.dataset.start);
        player.play().catch(() => { /* The native controls still allow manual playback. */ });
        if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:'start'});
      });
    }
    const news = document.querySelector('#news-list');
    if (news) {
      const [newer, older] = document.querySelectorAll('.news-controls button');
      const items = [...news.children];
      const limit = () => news.scrollWidth - news.clientWidth;
      const positions = () => items.map(item => Math.min(limit(), item.offsetLeft - items[0].offsetLeft));
      function updateButtons() {
        newer.disabled = news.scrollLeft < 2;
        older.disabled = news.scrollLeft >= limit() - 2;
      }
      function goTo(left) {
        news.scrollTo({left, behavior: reduceMotion.matches ? 'instant' : 'smooth'});
      }
      function step(direction) {
        const stops = positions();
        const next = direction > 0 ? stops.find(x => x > news.scrollLeft + 2)
          : stops.reverse().find(x => x < news.scrollLeft - 2);
        if (next !== undefined) goTo(next);
      }
      older.addEventListener('click', () => step(1));
      newer.addEventListener('click', () => step(-1));
      news.addEventListener('scroll', updateButtons, {passive:true});
      new ResizeObserver(updateButtons).observe(news);
      updateButtons();
      news.addEventListener('keydown', event => {
        const i = items.indexOf(event.target.closest('li'));
        if (i < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
        const to = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:items.length-1}[event.key];
        if (to === undefined) return;
        event.preventDefault();
        const item = items[to];
        if (item) {
          item.querySelector('a').focus({preventScroll:true});
          item.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduceMotion.matches?'instant':'smooth'});
        }
      });
      // Touch and trackpads scroll natively. Capture the mouse only after a real drag.
      let drag;
      let dragged = false;
      news.addEventListener('pointerdown', e => {
        dragged = false;
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag = {id:e.pointerId, x:e.clientX, start:news.scrollLeft};
      });
      news.addEventListener('pointermove', e => {
        if (!drag || drag.id !== e.pointerId) return;
        if (!e.buttons) { endDrag(e); return; }
        const dx = drag.x - e.clientX;
        if (!dragged && Math.abs(dx) < 6) return;
        if (!dragged) {
          dragged = true;
          news.setPointerCapture(e.pointerId);
          news.classList.add('dragging');
        }
        news.scrollLeft = drag.start + dx;
      });
      function endDrag(e) {
        if (!drag || drag.id !== e.pointerId) return;
        if (dragged) {
          const dx = news.scrollLeft - drag.start;
          const stops = positions();
          const target = Math.abs(dx) > 35 ? news.scrollLeft + Math.sign(dx) * items[0].offsetWidth * .38 : drag.start;
          const snap = stops.reduce((best, x) => Math.abs(x-target) < Math.abs(best-target) ? x : best);
          news.classList.remove('dragging');
          goTo(snap);
        }
        drag = null;
      }
      news.addEventListener('pointerup', endDrag);
      news.addEventListener('pointercancel', endDrag);
      news.addEventListener('lostpointercapture', endDrag);
      news.addEventListener('click', e => {
        if (dragged && e.detail) e.preventDefault();
      }, true);
      // Return from a pitch page with its card in view.
      const selected = items.find(item => '#' + item.id === location.hash);
      if (selected) {
        news.scrollLeft = positions()[items.indexOf(selected)];
        document.getElementById('news').scrollIntoView();
      }
    }
    // Build the timeline from the same dates and media as the main list.
    const timeline = document.querySelector('#timeline');
    if (timeline) {
      const list = timeline.querySelector('ul');
      const track = timeline.querySelector('.year-track');
      const showAll = timeline.querySelector('.show-all');
      const status = timeline.querySelector('.timeline-status');
      const projects = [...document.querySelectorAll('.project')].map(card => {
        const dates = card.querySelector('.dates');
        const years = [...dates.querySelectorAll('time')].map(t => Number(t.textContent));
        const start = years[0];
        const end = dates.textContent.includes('Present') ? Infinity : years.at(-1);
        return {card, dates, start, end};
      });
      const latest = Math.max(...projects.map(p => Number.isFinite(p.end) ? p.end : p.start));
      const earliest = Math.min(...projects.map(p => p.start));
      projects.sort((a,b) => b.end - a.end || b.start - a.start);

      for (const project of projects) {
        const {card, dates} = project;
        const heading = card.querySelector('h4');
        const link = heading.querySelector('a').cloneNode(false);
        link.className = 'timeline-link';
        const title = document.createElement('span');
        title.className = 'timeline-name';
        title.textContent = heading.dataset.short || heading.textContent;
        const media = card.querySelector('.thumb > :first-child').cloneNode(true);
        media.setAttribute('aria-hidden','true');
        if (media.matches('video')) {
          media.className = 'timeline-video';
          media.muted = true;
          media.loop = false;
          const play = () => {
            if (!reduceMotion.matches) media.play().catch(() => {});
          };
          const pause = () => media.pause();
          link.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') play(); });
          link.addEventListener('pointerleave', pause);
          link.addEventListener('focus', play);
          link.addEventListener('blur', pause);
          reduceMotion.addEventListener('change', pause);
        } else if (media.matches('.seat')) {
          // The seat animation is controlled separately in the main project row.
          media.querySelector('source').media = 'all';
        }
        link.append(media, title, dates.cloneNode(true));
        project.tile = document.createElement('li');
        project.tile.append(link);
        list.append(project.tile);
      }

      function showYear(year, initial = false) {
        let count = 0;
        for (const {tile,start,end} of projects) {
          tile.hidden = year !== null && (year < start || year > end);
          if (tile.hidden) tile.querySelector('video')?.pause();
          else count++;
        }
        for (const button of track.children) {
          button.setAttribute('aria-pressed', Number(button.textContent) === year);
        }
        showAll.textContent = year === null ? 'Latest year' : 'Show all (' + projects.length + ')';
        status.textContent = year === null ? 'Showing all ' + count + ' projects' :
          'Showing ' + count + (count === 1 ? ' project' : ' projects') + ' from ' + year;
        if (initial) return;
        if (timeline.getBoundingClientRect().bottom > innerHeight) timeline.scrollIntoView();
        // Restore the selected year when returning via browser Back.
        history.replaceState({...history.state, timelineYear:year}, '');
      }
      for (let year = latest; year >= earliest; year--) {
        if (!projects.some(p => p.start <= year && year <= p.end)) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = year;
        button.setAttribute('aria-controls', list.id);
        button.addEventListener('click', () => showYear(year));
        track.append(button);
      }
      showAll.addEventListener('click', () => showYear(track.querySelector('[aria-pressed=true]') ? null : latest));
      const previous = history.state?.timelineYear;
      showYear(previous === null || (previous >= earliest && previous <= latest) ? previous : latest, true);
    }
    const jumpLinks = [...document.querySelectorAll('.side-nav a')];
    if (jumpLinks.length) {
      function highlight() {
        let active = jumpLinks[0];
        for (const link of jumpLinks) {
          const section = document.querySelector(link.hash);
          if (section.getBoundingClientRect().top <= 93) active = link;
          link.removeAttribute('aria-current');
        }
        if (window.scrollY + innerHeight >= root.scrollHeight - 2) active = jumpLinks.at(-1);
        active.setAttribute('aria-current','location');
      }
      highlight();
      window.addEventListener('scroll',highlight,{passive:true});
      window.addEventListener('resize',highlight);
    }
    for (const card of document.querySelectorAll('.project')) {
      card.addEventListener('click',e => {
        if (e.target.closest('a,button,video,audio') || window.getSelection()?.toString()) return;
        card.querySelector('.details').click();
      });
    }
  });
})();
