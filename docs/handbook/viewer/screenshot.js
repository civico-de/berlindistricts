(() => {
  const links = Array.from(document.querySelectorAll('article a[href$=".webp"]')).filter((link) =>
    link.querySelector('img'),
  );
  if (!links.length || typeof HTMLDialogElement === 'undefined') return;

  const dialog = document.createElement('dialog');
  dialog.className = 'screenshot-viewer';
  dialog.setAttribute('aria-labelledby', 'screenshot-title');
  dialog.innerHTML = `
    <header>
      <h2 id="screenshot-title" aria-live="polite"></h2>
      <button type="button" class="close" autofocus>Close</button>
    </header>
    <div class="image-stage" role="region" aria-label="Screenshot" tabindex="0"><img alt=""></div>
    <footer>
      <button type="button" class="previous" aria-label="Previous screenshot">←</button>
      <output></output>
      <button type="button" class="next" aria-label="Next screenshot">→</button>
      <button type="button" class="zoom">Actual size</button>
      <button type="button" class="fullscreen">Full screen</button>
    </footer>`;
  document.body.append(dialog);

  const stage = dialog.querySelector('.image-stage');
  const image = stage.querySelector('img');
  const zoom = dialog.querySelector('.zoom');
  const fullscreen = dialog.querySelector('.fullscreen');
  const previous = dialog.querySelector('.previous');
  const next = dialog.querySelector('.next');
  let current = 0;
  let opener;
  let ownsFullscreen = false;

  function setZoom(actual) {
    stage.classList.toggle('is-zoomed', actual);
    zoom.textContent = actual ? 'Fit to screen' : 'Actual size';
    stage.scrollTo(0, 0);
  }

  function show(index) {
    if (index < 0 || index >= links.length) return;
    current = index;
    const link = links[index];
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    dialog.querySelector('h2').textContent = image.alt || 'Screenshot';
    dialog.querySelector('output').textContent = index + 1 + ' / ' + links.length;
    previous.disabled = index === 0;
    next.disabled = index === links.length - 1;
    setZoom(false);
  }

  for (const [index, link] of links.entries()) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
        return;
      event.preventDefault();
      opener = link;
      show(index);
      dialog.showModal();
    });
  }

  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  dialog.addEventListener('keydown', (event) => {
    if (stage.classList.contains('is-zoomed') || event.altKey || event.ctrlKey || event.metaKey)
      return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });

  stage.addEventListener('click', (event) => {
    if (event.target === stage) dialog.close();
  });
  zoom.addEventListener('click', () => setZoom(!stage.classList.contains('is-zoomed')));
  image.addEventListener('click', (event) => {
    const bounds = image.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const actual = !stage.classList.contains('is-zoomed');
    setZoom(actual);
    if (actual)
      stage.scrollTo(
        x * image.clientWidth - stage.clientWidth / 2,
        y * image.clientHeight - stage.clientHeight / 2,
      );
  });

  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        ownsFullscreen = true;
        if (!dialog.open && document.fullscreenElement) await document.exitFullscreen();
      }
    } catch {
      fullscreen.hidden = true;
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    if (!document.fullscreenElement) ownsFullscreen = false;
  });
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (ownsFullscreen && document.fullscreenElement) document.exitFullscreen();
    opener.focus({ preventScroll: true });
  });
})();
