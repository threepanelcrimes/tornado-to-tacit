(() => {
  'use strict';
  const steps = Array.from(document.querySelectorAll('.step'));
  const heads = steps.map(s => s.querySelector('.head'));
  const position = document.querySelector('#position');
  const all = document.querySelector('.all');
  const meter = document.querySelectorAll('.meter i');
  const methods = Array.from(document.querySelectorAll('.methods button'));
  const current = { index: 0, overview: false };
  const controlled = button => document.getElementById(button.getAttribute('aria-controls'));

  function show(index, overview, jump = false) {
    current.index = index;
    current.overview = overview;
    all.setAttribute('aria-pressed', String(overview));
    all.querySelector('span').textContent = overview ? 'One step' : 'Show all';
    position.textContent = overview ? 'All four steps' : 'Step ' + (index + 1) + ' of 4';
    meter.forEach((bar, i) => bar.classList.toggle('lit', overview || i <= index));
    heads.forEach((head, i) => {
      const open = i === index || overview;
      head.setAttribute('aria-expanded', String(open));
      if (i === index && !overview) head.setAttribute('aria-current','step');
      else head.removeAttribute('aria-current');
      controlled(head).hidden = !open;
    });
    if (jump) {
      const active = heads[index];
      active.focus({preventScroll: true});
      const rect = active.getBoundingClientRect();
      if (rect.top < 12 || rect.bottom > innerHeight * .60) active.scrollIntoView({block: 'start'});
    }
  }
  heads.forEach((head, i) => {
    head.addEventListener('click', () => {
      if (current.overview || current.index !== i) return show(i, false, true);
      // An expanded step can be closed to leave just the four headings.
      const opening = controlled(head).hidden;
      controlled(head).hidden = !opening;
      head.setAttribute('aria-expanded', String(opening));
      if (opening) head.setAttribute('aria-current','step');
      else head.removeAttribute('aria-current');
    });
  });
  all.addEventListener('click', () => show(current.index, !current.overview));
  document.querySelectorAll('.next').forEach((button, i) => button.addEventListener('click', () => show(i+1, false, true)));
  function select(method) {
    methods.forEach(option => {
      controlled(option).hidden = option !== method;
      option.setAttribute('aria-pressed', String(option === method));
    });
  }
  methods.forEach(option => option.addEventListener('click', () => select(option)));
  function pending() {
    const item = document.getElementById('pending');
    item.open = true;
    item.querySelector('summary').focus({preventScroll: true});
  }
  document.querySelector('.help').addEventListener('click', pending);
  function revealPrivacy() {
    document.getElementById('privacy').open = true;
  }
  document.querySelectorAll('a[href="#privacy"]').forEach(link => link.addEventListener('click', revealPrivacy));
  if (location.hash === '#pending') pending();
  show(0, false);
  select(methods[0]);
  document.documentElement.classList.add('interactive');
})();
