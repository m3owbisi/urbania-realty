(() => {
  'use strict';
  const root = document.getElementById('perry-flipbook');
  const stage = root.querySelector('.fb-stage');
  const viewport = root.querySelector('.fb-window');
  const camera = root.querySelector('.fb-camera');
  const contact = root.querySelector('.fb-contact');
  const book = root.querySelector('.fb-book');
  const turnLayer = root.querySelector('.fb-turn-layer');
  const hit = root.querySelector('.fb-hit');
  const count = root.querySelector('.fb-count');
  const hint = root.querySelector('#fb-gesture-hint');
  const transcript = root.querySelector('.fb-transcript');
  const notice = root.querySelector('.fb-notice');
  const retry = root.querySelector('.fb-retry');
  const turnButtons = [...root.querySelectorAll('[data-turn]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pageText = window.PERRY_CROSS_TEXT ?? [];
  const total = 27;
  const ratio = 1920 / 1080;
  const coverOverhang = 5;
  root.style.setProperty('--cover-overhang', `${coverOverhang}px`);
  const warmed = new Set();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const mix = (from, to, progress) => from + (to - from) * progress;
  function smoothstep(from, to, value) {
    const t = clamp((value - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
  }
  let mode = 'phone';
  let page = 0;
  let reading = false;
  let gesture;
  let turn;
  let animation;
  let cameraPosition = { x: 0, y: 0, scale: 1 };
  let mouseAnchor;
  let layout;
  let settlingUntil = 0;
  let queuedDirection = 0;
  let wheelSwipe = { time: 0, distance: 0, turned: false };
  let warmingScheduled = false;

  if (new URLSearchParams(location.search).get('background') === 'transparent') {
    root.dataset.transparent = '';
  }

  function visiblePages(index = page) {
    if (mode === 'phone' || isCover(index)) return [index];
    const first = index % 2 ? index : index - 1;
    // There is one unpaired interior page before the back cover.
    return [first, isCover(first + 1) ? null : first + 1];
  }

  function pageUrl(index, detail = false) {
    const number = String(index + 1).padStart(2, '0');
    return `pages/page-${number}${detail ? '@2x' : ''}.webp`;
  }

  function imageSize() {
    if (reading) return '2160px';
    const density = window.devicePixelRatio || 1;
    const fit = layout.width * density < 1240 ? Math.min(layout.width, 1078 / density) : layout.width;
    return `${Math.max(1, Math.floor(fit))}px`;
  }

  function setImageSources(image, index) {
    image.sizes = imageSize();
    image.srcset = `${pageUrl(index)} 1080w, ${pageUrl(index, true)} 2160w`;
    image.src = pageUrl(index);
  }

  function refreshNotice() {
    notice.hidden = !book.querySelector('img[data-failed]');
  }

  function warmAdjacentPages() {
    if (warmingScheduled || navigator.connection?.saveData) return;
    warmingScheduled = true;
    const warm = () => {
      warmingScheduled = false;
      for (const direction of [1, -1]) {
        const next = nextPage(direction);
        if (next === null) continue;
        for (const index of visiblePages(next)) {
          if (index === null || warmed.has(index)) continue;
          warmed.add(index);
          const image = new Image();
          image.fetchPriority = 'low';
          image.addEventListener('error', () => warmed.delete(index), { once: true });
          setImageSources(image, index);
        }
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 550 });
    else setTimeout(warm, 60);
  }

  function makePage(index, gutter) {
    const sheet = layer('fb-page');
    if (gutter) sheet.dataset.gutter = gutter;
    if (index === null) {
      sheet.dataset.blank = '';
      return sheet;
    }
    sheet.dataset.page = String(index + 1);
    const image = new Image(1080, 1920);
    image.alt = '';
    image.decoding = 'sync';
    image.draggable = false;
    image.addEventListener('load', () => {
      delete image.dataset.failed;
      if (book.contains(image)) refreshNotice();
    });
    image.addEventListener('error', () => {
      if (image.hasAttribute('srcset')) {
        image.removeAttribute('srcset');
        return;
      }
      image.dataset.failed = '';
      if (book.contains(image)) refreshNotice();
    });
    setImageSources(image, index);
    sheet.append(image);
    return sheet;
  }

  function modeForViewport() {
    const pairedWidth = Math.min((viewport.clientWidth - 32) / 2, (viewport.clientHeight - 24) / ratio);
    return viewport.clientWidth >= 680 && pairedWidth >= 250 ? 'desktop' : 'phone';
  }

  function bounds(index = page) {
    const indices = visiblePages(index);
    const frameWidth = viewport.clientWidth;
    const frameHeight = viewport.clientHeight;
    const horizontalPadding = mode === 'phone' ? 24 : 32;
    const verticalPadding = mode === 'phone' ? 16 : 24;
    const width = Math.max(0, Math.min((frameWidth - horizontalPadding) / (mode === 'phone' ? 1 : 2),
      (frameHeight - verticalPadding) / ratio));
    const height = width * ratio;
    return { indices, width, height, frameWidth, frameHeight,
      left: (frameWidth - width * indices.length) / 2, top: (frameHeight - height) / 2 };
  }

  function placeContact(left, top, width, height) {
    contact.style.width = `${width + 2 * coverOverhang}px`;
    contact.style.height = `${height + 2 * coverOverhang}px`;
    contact.style.transform = `translate3d(${left - coverOverhang}px, ${top - coverOverhang}px, 0)`;
  }

  function gutterFor(indices, column) {
    return indices.length === 2 ? (column ? 'left' : 'right') : '';
  }

  function isCover(index) {
    return index === 0 || index === total - 1;
  }

  function makePanel(index, gutter) {
    const panel = layer('fb-panel');
    if (gutter) panel.dataset.gutter = gutter;
    panel.append(layer('fb-case'), makePage(index, gutter));
    return panel;
  }

  function showBook() {
    layout = bounds();
    const { indices, width, height, left, top } = layout;
    Object.assign(book.style, { visibility: '', left: `${left}px`, top: `${top}px`,
      width: `${width * indices.length}px`, height: `${height}px` });
    book.style.setProperty('--page-width', `${width}px`);
    book.replaceChildren(...indices.map((id, i) => makePanel(id, gutterFor(indices, i))));
    placeContact(left, top, width * indices.length, height);
    refreshNotice();
    warmAdjacentPages();
    const sections = indices.filter((index) => index !== null).map((index) => {
      const article = document.createElement('article');
      const heading = document.createElement('h2');
      const text = document.createElement('p');
      heading.textContent = `Page ${index + 1}`;
      text.textContent = pageText[index] ?? '';
      article.append(heading, text);
      return article;
    });
    transcript.replaceChildren(...sections);
  }

  function refreshControls() {
    const indices = visiblePages().filter((index) => index !== null);
    const current = indices.length === 1 ? indices[0] + 1 : `${indices[0] + 1}–${indices[1] + 1}`;
    count.textContent = `${current} / ${total}`;
    hit.setAttribute('aria-label', reading ? 'Return to the full page' : 'Zoom to twice the fitted size');
    hit.setAttribute('aria-pressed', String(reading));
    hint.textContent = mode === 'phone'
      ? (reading ? 'Drag to read. Tap to zoom out.' : 'Swipe, tap either margin, or use the arrows to turn. Tap the paper to zoom.')
      : (reading ? 'Move the pointer to look around. Click to zoom out.' : 'Click either margin, pull an edge, swipe, or use the arrows to turn. Click the paper to zoom.');
    const disabled = [reading || indices[0] === 0, reading || indices.at(-1) === total - 1];
    for (const [index, button] of turnButtons.entries()) {
      if (disabled[index] && document.activeElement === button) hit.focus({ preventScroll: true });
      button.disabled = disabled[index];
    }
  }

  function setCamera(position, duration = 0) {
    cameraPosition = position;
    camera.style.transition = duration && !reducedMotion.matches
      ? `transform ${duration}ms cubic-bezier(.18,.72,.2,1)` : 'none';
    camera.style.transform = `translate3d(${position.x}px, ${position.y}px, 0) scale(${position.scale})`;
  }

  function panBounds(x, y) {
    const { width, height, left, top, indices, frameWidth, frameHeight } = layout;
    const axis = (position, size, start, frame) => {
      if (size * 2 <= frame) return (frame - size * 2) / 2 - start * 2;
      return clamp(position, frame - (start + size) * 2, -start * 2);
    };
    return { x: axis(x, width * indices.length, left, frameWidth),
      y: axis(y, height, top, frameHeight), scale: 2 };
  }

  function toggleZoom(point) {
    if (turn) return;
    reading = !reading;
    if (reading) {
      if (point) {
        const column = clamp(Math.floor((point.x - layout.left) / layout.width), 0, layout.indices.length - 1);
        page = layout.indices[column] ?? page;
      }
      const anchor = point ?? { x: layout.frameWidth / 2, y: layout.frameHeight / 2 };
      const position = panBounds(-anchor.x, -anchor.y);
      mouseAnchor = { ...anchor, camera: position };
      setCamera(position, 290);
    } else {
      mouseAnchor = undefined;
      setCamera({ x: 0, y: 0, scale: 1 }, 290);
    }
    for (const image of book.querySelectorAll('img[srcset]')) {
      image.sizes = imageSize();
    }
    settlingUntil = performance.now() + (reducedMotion.matches ? 0 : 270);
    refreshControls();
  }

  function nextPage(direction) {
    const indices = visiblePages().filter((index) => index !== null);
    const target = direction > 0 ? indices.at(-1) + 1 : indices[0] - 1;
    return target < 0 || target >= total ? null : target;
  }

  function layer(className) {
    const element = document.createElement('div');
    element.className = className;
    return element;
  }

  function startTurn(direction) {
    const target = nextPage(direction);
    if (target === null || reading || turn) return false;
    const from = layout;
    const to = bounds(target);
    const { width, height } = from;
    const forward = direction > 0;
    const single = mode === 'phone';
    const closing = single && !forward;
    const sheetDirection = single ? 1 : direction;
    const frontColumn = forward ? from.indices.length - 1 : 0;
    const backColumn = forward ? 0 : to.indices.length - 1;
    const frontIndex = closing ? to.indices[0] : from.indices[frontColumn];
    const backIndex = single ? null : to.indices[backColumn];
    const cover = isCover(frontIndex) || frontIndex === null || isCover(backIndex);
    const overhang = cover ? coverOverhang : 0;
    const depth = cover ? 5.7 : 3.4;
    const front = makePage(frontIndex, gutterFor(from.indices, frontColumn));
    // The phone shows the right side of the binding. The same board closes in reverse.
    const back = makePage(backIndex, gutterFor(to.indices, backColumn));
    const bed = layer('fb-bed');
    const cast = layer('fb-cast');
    const castWindow = layer('fb-cast-window');
    const turnSpace = layer('fb-turn-space');
    const board = layer('fb-board');
    const fromHinge = single ? from.left : from.left + width * (frontColumn + Number(!forward));
    const toHinge = single ? fromHinge : to.left + width * (backColumn + Number(forward));
    const panels = [];
    function addPanel(index, gutter, offset) {
      const panel = makePanel(index, gutter);
      panel.classList.add('fb-retained');
      panel.style.width = `${width}px`;
      panel.style.height = `${height}px`;
      bed.append(panel);
      panels.push({ panel, offset });
    }
    if (single) addPanel(closing ? from.indices[0] : to.indices[0], '', 0);
    else {
      if (from.indices.length === 2) {
        const opposite = 1 - frontColumn;
        addPanel(from.indices[opposite], gutterFor(from.indices, opposite), forward ? -width : 0);
      }
      if (to.indices.length === 2) {
        const opposite = 1 - backColumn;
        addPanel(to.indices[opposite], gutterFor(to.indices, opposite), forward ? 0 : -width);
      }
    }

    board.style.setProperty('--page-width', `${width}px`);
    board.style.setProperty('--page-height', `${height}px`);
    board.style.setProperty('--edge-depth', `${depth}px`);
    board.dataset.hinge = sheetDirection > 0 ? 'left' : 'right';
    board.toggleAttribute('data-cover', cover);
    const frontFace = layer('fb-face fb-front');
    const backFace = layer('fb-face fb-back');
    if (cover) {
      frontFace.classList.add('fb-case');
      backFace.classList.add('fb-case');
    }
    const bottom = layer('fb-edge fb-rim');
    bottom.setAttribute('data-bottom', '');
    frontFace.append(front);
    backFace.append(back);
    board.append(frontFace, backFace, layer('fb-edge fb-fore-edge'), layer('fb-edge fb-rim'), bottom);
    if (cover) board.append(layer('fb-edge fb-fore-edge fb-hinge-edge'));
    // Allow the raised board to clear the top and bottom of the viewport at full lift.
    const clearance = Math.max(6, from.top - overhang - 7);
    const perspective = Math.max(2400, (width + overhang) * (1 + (height / 2 + overhang) / clearance));
    turnSpace.style.perspective = `${perspective}px`;
    turnSpace.append(board);
    Object.assign(cast.style, { width: `${width}px`, height: `${height * .98}px`, top: `${from.top + 5}px` });
    castWindow.append(cast);
    turnLayer.replaceChildren(bed, castWindow, turnSpace);
    turn = { direction, sheetDirection, target, from, to, fromHinge, toHinge, turnSpace,
      board, cast, castWindow, panels, width, overhang, perspective, single, closing, progress: 0 };
    if (!reducedMotion.matches) paintTurn(0);
    return true;
  }

  function paintTurn(progress) {
    const { direction, sheetDirection, from, to, fromHinge, toHinge, turnSpace,
      board, cast, castWindow, panels, width, overhang, perspective, single, closing } = turn;
    turn.progress = progress;
    const pose = closing ? 1 - progress : progress;
    const lift = Math.sin(Math.PI * pose);
    const slide = smoothstep(0, 1, progress);
    const hinge = mix(fromHinge, toHinge, slide);
    const bedLeft = hinge + Math.min(...panels.map(({ offset }) => offset));
    const bedRight = hinge + Math.max(...panels.map(({ offset }) => offset)) + width;
    const fromCover = !single && from.indices.length === 1;
    const toCover = !single && to.indices.length === 1;
    const extraSupport = fromCover ? smoothstep(.6, 1, progress) * width
      : toCover ? (1 - smoothstep(0, .48, progress)) * width : 0;
    const supportOnLeft = fromCover ? direction > 0 : direction < 0;
    placeContact(bedLeft - (supportOnLeft ? extraSupport : 0), from.top,
      bedRight - bedLeft + extraSupport, from.height);
    castWindow.style.clipPath = `inset(${from.top}px ${from.frameWidth - bedRight}px ${from.top}px ${bedLeft}px)`;
    book.style.visibility = progress === 0 ? '' : 'hidden';
    turnLayer.style.visibility = progress === 0 ? 'hidden' : '';
    turnSpace.style.opacity = single ? 1 - smoothstep(.73, 1, pose) : 1;
    board.style.setProperty('--front-gutter', 1 - smoothstep(.02, .22, pose));
    board.style.setProperty('--back-gutter', smoothstep(.72, .99, pose));
    board.style.setProperty('--board-shade', .12 * lift);
    const boardLeft = hinge - (sheetDirection < 0 ? width : 0) - overhang;
    // Choose the face from the camera and hinge so WebKit shows the same side as Chromium.
    const facing = Math.cos(Math.PI * pose) * perspective - sheetDirection * lift * (from.frameWidth / 2 - hinge);
    const face = facing >= 0 ? 'front' : 'back';
    if (board.dataset.face !== face) board.dataset.face = face;
    board.style.transform = `translate3d(${boardLeft}px, ${from.top - overhang}px, 0) rotateY(${-sheetDirection * 180 * pose}deg)`;
    for (const { panel, offset } of panels) {
      panel.style.transform = `translate3d(${hinge + offset}px, ${from.top}px, 0)`;
      panel.style.opacity = !single && to.indices.length === 1 ? 1 - smoothstep(.57, .96, progress) : 1;
    }
    cast.style.transform = `translate3d(${hinge + sheetDirection * width * (.13 - .50 * pose) - width / 2}px, 0, 0) scaleX(${.42 + lift * .73})`;
    cast.style.opacity = .39 * lift ** 1.7;
  }

  function finishTurn(commit) {
    if (commit) page = turn.target;
    turn = undefined;
    animation = undefined;
    turnLayer.replaceChildren();
    turnLayer.style.visibility = '';
    showBook();
    refreshControls();
    const next = queuedDirection;
    queuedDirection = 0;
    if (next) changePage(next);
  }

  function settleTurn(commit, velocity = 0) {
    if (reducedMotion.matches) {
      finishTurn(commit);
      return;
    }
    const target = commit ? 1 : 0;
    const offset = turn.progress - target;
    const started = performance.now();
    const phoneTurn = turn.single;
    const damping = phoneTurn ? (commit ? 8.4 : 10.8) : (commit ? 13.8 : 16);
    const velocityLimit = phoneTurn ? .55 : 2;
    const initialVelocity = clamp(velocity, -velocityLimit, velocityLimit);
    function step(now) {
      const elapsed = Math.max(0, (now - started) / 1000);
      // Critically damped motion preserves a little release momentum without bouncing.
      const remaining = (offset + (initialVelocity + damping * offset) * elapsed) * Math.exp(-damping * elapsed);
      paintTurn(clamp(target + remaining, 0, 1));
      if (elapsed >= (phoneTurn ? 1.02 : .72) || (elapsed >= .1 && Math.abs(remaining) < .003)) {
        finishTurn(commit);
      } else {
        animation = requestAnimationFrame(step);
      }
    }
    animation = requestAnimationFrame(step);
  }

  function changePage(direction) {
    if (gesture) return;
    if (turn && animation) {
      queuedDirection = direction;
      return;
    }
    if (startTurn(direction)) settleTurn(true, mode === 'phone' ? .12 : .35);
  }

  function resetView() {
    if (animation) cancelAnimationFrame(animation);
    animation = undefined;
    turn = undefined;
    queuedDirection = 0;
    gesture = undefined;
    reading = false;
    mouseAnchor = undefined;
    delete hit.dataset.drag;
    turnLayer.replaceChildren();
    turnLayer.style.visibility = '';
    setCamera({ x: 0, y: 0, scale: 1 });
    showBook();
    refreshControls();
  }

  function fitReader() {
    mode = modeForViewport();
    stage.dataset.mode = mode;
    resetView();
  }

  function localPoint(event) {
    const rect = viewport.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPaper({ x, y }) {
    return y >= layout.top - coverOverhang && y <= layout.top + layout.height + coverOverhang
      && marginDirection(x) === 0;
  }

  function marginDirection(x) {
    if (x < layout.left - coverOverhang) return -1;
    if (x > layout.left + layout.width * layout.indices.length + coverOverhang) return 1;
    return 0;
  }

  function distanceToEdge(point, direction) {
    return direction > 0
      ? layout.left + layout.width * layout.indices.length + coverOverhang - point.x
      : point.x - (layout.left - coverOverhang);
  }

  function atGrip(point, direction) {
    const edge = distanceToEdge(point, direction);
    return edge >= 0 && edge <= Math.min(35, layout.width * .18) && nextPage(direction) !== null;
  }

  function dragProgress(distance) {
    // Keep some of the phone turn for the release, even after a fast, long swipe.
    if (turn.single) return distance <= .5 ? distance * .92 : .46 + (distance - .5) * .42;
    // A rigid board's free edge travels with the cosine of its hinge angle.
    return gesture.edgePull ? Math.acos(1 - 2 * distance) / Math.PI : distance;
  }

  hit.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || turn) return;
    const point = localPoint(event);
    const side = reading ? 0 : marginDirection(point.x);
    if (!reading && (side ? nextPage(side) === null : !onPaper(point))) return;
    gesture = { point, side, pointer: event.pointerId, start: cameraPosition, moved: false, velocity: 0 };
    hit.setPointerCapture(event.pointerId);
  });

  hit.addEventListener('pointermove', (event) => {
    const point = localPoint(event);
    const side = marginDirection(point.x);
    hit.dataset.margin = String(!reading && side !== 0 && nextPage(side) !== null);
    hit.dataset.onPaper = String(onPaper(point));
    hit.dataset.grip = String(onPaper(point) && (atGrip(point, 1) || atGrip(point, -1)));
    if (gesture?.pointer === event.pointerId) {
      const dx = point.x - gesture.point.x;
      const dy = point.y - gesture.point.y;
      gesture.moved ||= Math.hypot(dx, dy) > 7;
      if (!gesture.moved || gesture.side) return;
      if (reading) {
        hit.dataset.drag = 'true';
        setCamera(panBounds(gesture.start.x + dx, gesture.start.y + dy));
      } else {
        if (!turn) {
          const direction = dx < 0 ? 1 : -1;
          const grippingEdge = atGrip(gesture.point, direction);
          if (Math.abs(dx) < Math.max(7, Math.abs(dy) * (grippingEdge ? .58 : 1.24))) return;
          gesture.edgePull = grippingEdge && mode === 'desktop';
          const distance = gesture.edgePull
            ? 2 * (layout.width + coverOverhang - distanceToEdge(gesture.point, direction))
            : layout.width * .88;
          if (!startTurn(direction)) return;
          gesture.distance = distance;
        }
        if (!turn) return;
        hit.dataset.drag = 'true';
        const distance = clamp(-turn.direction * dx / gesture.distance, 0, 1);
        const progress = dragProgress(distance);
        gesture.releasedPastCenter = distance >= .5;
        const dt = Math.max(8, event.timeStamp - (gesture.lastTime ?? event.timeStamp - 16));
        gesture.velocity = mix(gesture.velocity, (progress - turn.progress) * 1000 / dt, .4);
        gesture.lastTime = event.timeStamp;
        if (reducedMotion.matches) turn.progress = progress;
        else paintTurn(progress);
      }
      return;
    }
    if (!reading || mode === 'phone' || event.pointerType !== 'mouse' || performance.now() < settlingUntil) return;
    mouseAnchor ??= { ...point, camera: cameraPosition };
    setCamera(panBounds(mouseAnchor.camera.x - (point.x - mouseAnchor.x) * 1.6,
      mouseAnchor.camera.y - (point.y - mouseAnchor.y) * 1.6), 105);
  });

  function endGesture(event, canceled = false) {
    if (gesture?.pointer !== event.pointerId) return;
    const { moved, side, lastTime, velocity, releasedPastCenter } = gesture;
    gesture = undefined;
    delete hit.dataset.drag;
    if (turn) {
      const recentMovement = event.timeStamp - lastTime < 95;
      settleTurn(!canceled && releasedPastCenter, !canceled && recentMovement ? velocity : 0);
    }
    else if (!moved && !canceled) {
      const point = localPoint(event);
      if (!side) toggleZoom(point);
      else if (marginDirection(point.x) === side) changePage(side);
    }
    else if (reading && mode === 'desktop') mouseAnchor = { ...localPoint(event), camera: cameraPosition };
  }

  hit.addEventListener('pointerup', endGesture);
  hit.addEventListener('pointercancel', (event) => endGesture(event, true));
  hit.addEventListener('lostpointercapture', (event) => endGesture(event, true));
  hit.addEventListener('click', (event) => { if (event.detail === 0) toggleZoom(); });
  viewport.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.shiftKey || reading || !event.deltaX || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.5) return;
    const direction = Math.sign(event.deltaX);
    if (!onPaper(localPoint(event)) || (!turn && nextPage(direction) === null)) return;
    event.preventDefault();
    if (event.timeStamp - wheelSwipe.time > 160) wheelSwipe = { time: 0, distance: 0, turned: false };
    wheelSwipe.time = event.timeStamp;
    if (wheelSwipe.turned) return;
    const delta = event.deltaX * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? layout.frameWidth : 1);
    wheelSwipe.distance += delta;
    if (Math.abs(wheelSwipe.distance) >= 42) {
      wheelSwipe.turned = true;
      changePage(Math.sign(wheelSwipe.distance));
    }
  }, { passive: false });

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && reading) {
      event.preventDefault();
      toggleZoom();
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (reading) {
        event.preventDefault();
        const dx = event.key === 'ArrowLeft' ? 85 : event.key === 'ArrowRight' ? -85 : 0;
        const dy = event.key === 'ArrowUp' ? 85 : event.key === 'ArrowDown' ? -85 : 0;
        setCamera(panBounds(cameraPosition.x + dx, cameraPosition.y + dy), 130);
        mouseAnchor = undefined;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        changePage(event.key === 'ArrowRight' ? 1 : -1);
      }
    }
  });

  for (const button of turnButtons) button.addEventListener('click', () => changePage(Number(button.dataset.turn)));
  retry.addEventListener('click', () => {
    showBook();
    hit.focus();
  });
  fitReader();
  new ResizeObserver(() => {
    if (viewport.clientWidth !== layout.frameWidth || viewport.clientHeight !== layout.frameHeight) fitReader();
  }).observe(viewport);
})();
