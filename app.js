'use strict';

(() => {
  const $ = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const header = $('header');
  const toggle = $('#toggle');
  const links = all('#menu a');
  const dock = $('.dock');
  const compact = matchMedia('(max-width: 960px)');

  function menu(open) {
    header.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('use').setAttribute('href', open ? '#close' : '#burger');
  }
  toggle.onclick = event => {
    const open = !header.classList.contains('open');
    menu(open);
    if (open && event?.detail === 0) links[0].focus({preventScroll:true});
  };
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) menu(false);
  });
  header.addEventListener('focusout', e => {
    if (!header.contains(e.relatedTarget)) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('open')) {
      menu(false);
      toggle.focus();
    }
  });
  compact.addEventListener('change', () => menu(false));
  const anchors = links.map(link => $(link.hash));
  const download = $('#unduh');
  const home = $('#beranda');
  let queued = false;
  function scrollState() {
    queued = false;
    const limit = header.offsetHeight + 0.2 * innerHeight;
    let index = 0;
    anchors.forEach((section, n) => {
      if (section.getBoundingClientRect().top <= limit &&
          section.offsetTop >= anchors[index].offsetTop) index = n;
    });
    links.forEach((link, n) => {
      if (n === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    dock.hidden = !(innerWidth <= 760 && home.getBoundingClientRect().bottom < header.offsetHeight &&
      download.getBoundingClientRect().top > innerHeight);
  }
  function queueScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scrollState);
  }
  addEventListener('scroll', queueScroll, {passive:true});
  addEventListener('resize', queueScroll);
  document.addEventListener('toggle', queueScroll, true);
  scrollState();

  const version = $('#versi');
  const editor = $('#edit');
  const film = $('#film');
  const video = film.querySelector('video');
  $('.version').onclick = () => { version.open = true; };
  function handleHash() {
    if (location.hash === '#versi') version.open = true;
    if (location.hash === '#edit' && !editor.open) editor.showModal();
  }
  handleHash();
  addEventListener('hashchange', handleHash);
  $('#try').onclick = () => editor.showModal();
  editor.onclose = () => {
    if (location.hash === '#edit') history.replaceState(null, '', '#fitur');
  };
  $('#watch').onclick = () => {
    film.showModal();
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => { /* Native controls and the MP4 link remain available. */ });
  };
  film.onclose = () => video.pause();
  for (const dialog of [film, editor]) {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const {left, right, top, bottom} = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right ||
          event.clientY < top || event.clientY > bottom) dialog.close();
    });
  }

  function chooser(selector, select) {
    const group = all(selector);
    group.forEach(btn => {
      btn.onclick = () => {
        group.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        select(btn);
      };
    });
  }
  chooser('.gallery button', btn => {
    $('#shot').src = 'assets/' + btn.dataset.shot + '.webp';
    $('#shot').alt = btn.dataset.alt;
  });
  chooser('.choices button', btn => {
    for (const pane of all('.samples article')) {
      pane.hidden = pane.id !== btn.getAttribute('aria-controls');
    }
  });
  const search = $('#cari');
  const questions = all('#questions details');
  function filter() {
    const words = search.value.trim().toLowerCase().split(/\s+/);
    questions.forEach(q => {
      const haystack = q.textContent.toLowerCase();
      q.hidden = !words.every(word => haystack.includes(word));
    });
    $('#empty').hidden = questions.some(q => !q.hidden);
    queueScroll();
  }
  search.oninput = filter;
  $('#reset-search').onclick = () => {
    search.value = '';
    filter();
    search.focus();
  };

  // Keep every download and the QR code in sync with the main APK link.
  const drive = $('.intro .apk').href;
  all('.apk').forEach(a => { a.href = drive; });
  if (typeof qrcode === 'function') {
    const qr = qrcode(0,'M');
    qr.addData(drive);
    qr.make();
    $('#qr div').innerHTML = qr.createSvgTag({cellSize:4,margin:16,scalable:true});
    $('#qr').hidden = false;
  }
})();
