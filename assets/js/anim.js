/* ==========================================================================
   anim.js — トップページの動き
   - 見出しを1文字ずつ（自前で分割して GSAP で動かす）
   - 押すと羊が降ってきて積み重なる（Matter.js の物理演算）
   - スクロールに合わせた動き（GSAP ScrollTrigger）
   OS の「視差効果を減らす」がオンのときは、すべて止めて静かに表示します。
   ========================================================================== */
(() => {
  const hero = document.querySelector('.hero');
  if (!hero || !window.gsap) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { gsap } = window;
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---- 文字を1文字ずつ span に分ける（<br> と「12」はそのまま） ---- */
  function split(el) {
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.trim());
    const chars = [];
    const walk = parent => {
      [...parent.childNodes].forEach(node => {
        if (node.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const ch of node.textContent) {
            if (!ch.trim()) { frag.append(ch); continue; }
            const s = document.createElement('span');
            s.className = 'char';
            s.setAttribute('aria-hidden', 'true');
            s.textContent = ch;
            frag.append(s);
            chars.push(s);
          }
          node.replaceWith(frag);
        } else if (node.nodeType === 1 && node.tagName !== 'BR') {
          if (node.classList.contains('tcy')) {
            node.classList.add('char');
            node.setAttribute('aria-hidden', 'true');
            chars.push(node);
          } else walk(node);
        }
      });
    };
    walk(el);
    return chars;
  }
  const charStyle = '.char{display:inline-block}';
  document.head.insertAdjacentHTML('beforeend', '<style>' + charStyle + '</style>');

  /* ==========================================================================
     1) 最初の登場
     ========================================================================== */
  const heroChars = split(hero.querySelector('h1'));
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .from(heroChars, {
      yPercent: -140,
      opacity: 0,
      rotation: () => rand(-25, 25),
      duration: .7,
      stagger: .06,
      ease: 'back.out(2.2)'
    })
    .from('.hero-copy small', { opacity: 0, duration: .4 }, '-=.4')
    .from('#jump', { scale: .3, opacity: 0, rotation: -12, duration: 1.2, ease: 'elastic.out(1, .5)' }, .25)
    .from('.hero-side > *', { x: 30, opacity: 0, stagger: .1, duration: .5 }, .7)
    .from('.poke', { scale: 0, rotation: -20, duration: .5, ease: 'back.out(3)' }, 1.2);

  /* ==========================================================================
     2) 押すと降ってくる羊（Matter.js）
     ========================================================================== */
  const M = window.Matter;
  const jump = document.querySelector('#jump');
  const bigImg = jump.querySelector('img');
  const items = [];

  // 小さい羊は、軽い画像を1回だけ作って使い回す（元のイラストは線が細かく、1匹ずつ描くと重い）
  let lambSrc = window.HITSUJI_ART.plain;
  const lambArt = new Image();
  lambArt.onload = () => {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = Math.round(240 * lambArt.height / lambArt.width);
    c.getContext('2d').drawImage(lambArt, 0, 0, c.width, c.height);
    lambSrc = c.toDataURL();
  };
  lambArt.src = lambSrc;

  // 動きの途中でもずれないよう、変形前の位置を測る
  function boxInHero(el) {
    let x = 0, y = 0;
    for (let n = el; n && n !== hero; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  // マウスの位置が大きな羊の上かどうか（積もった小さい羊が重なっていても判定できる）
  function overJump(e) {
    const r = jump.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
    return nx * nx + ny * ny < .25;
  }

  /* ---- 大きな羊：押すとむぎゅっとつぶれる／マウスを乗せている間は、間をおいて動き続ける ---- */
  gsap.set(bigImg, { transformOrigin: '50% 100%' });
  const rest = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
  const moves = [
    // ゆらゆら
    t => t.to(bigImg, { rotation: -4, duration: .28, ease: 'sine.out' })
      .to(bigImg, { rotation: 3.5, duration: .4, ease: 'sine.inOut' })
      .to(bigImg, { rotation: -1.5, duration: .32, ease: 'sine.inOut' })
      .to(bigImg, { rotation: 0, duration: .28, ease: 'sine.inOut' }),
    // ぴょん
    t => t.to(bigImg, { scaleX: 1.05, scaleY: .93, duration: .18, ease: 'power2.out' })
      .to(bigImg, { y: '-7%', scaleX: .97, scaleY: 1.04, duration: .24, ease: 'power2.out' })
      .to(bigImg, { y: 0, scaleX: 1, scaleY: 1, duration: .2, ease: 'power2.in' })
      .to(bigImg, { scaleX: 1.04, scaleY: .95, duration: .09 })
      .to(bigImg, { scaleX: 1, scaleY: 1, duration: .55, ease: 'elastic.out(1, .45)' }),
    // すーっと深呼吸
    t => t.to(bigImg, { scaleX: 1.025, scaleY: 1.045, duration: .55, ease: 'sine.inOut' })
      .to(bigImg, { scaleX: 1, scaleY: 1, duration: .6, ease: 'sine.inOut' })
  ];
  let hovering = false, busy = null, wait = null, step = 0;
  function idle() {
    if (!hovering || busy) return;
    busy = gsap.timeline({ onComplete: next });
    moves[step++ % moves.length](busy);
  }
  function next() {
    busy = null;
    wait && wait.kill();
    if (hovering) wait = gsap.delayedCall(.9, idle);
  }
  function setHover(on) {
    if (on === hovering) return;
    hovering = on;
    if (on) { wait && wait.kill(); idle(); }
  }
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') setHover(overJump(e)); });
  hero.addEventListener('pointerleave', () => setHover(false));
  function squash() {
    busy && busy.kill();
    wait && wait.kill();
    gsap.killTweensOf(bigImg);
    busy = gsap.timeline({ onComplete: next })
      .to(bigImg, Object.assign({}, rest, { scaleX: 1.07, scaleY: .88, duration: .07, ease: 'power2.out' }))
      .to(bigImg, { scaleX: 1, scaleY: 1, duration: .65, ease: 'elastic.out(1.1, .4)' });
  }
  window.HitsujiFX = { drop() {}, clear() {}, celebrate() {}, squash };

  if (M) {
    hero.classList.add('physics');
    const { Engine, Bodies, Composite, Body, Mouse, MouseConstraint } = M;
    const engine = Engine.create();
    engine.gravity.y = 1.1;
    const SHEEP = 0x0002;
    let statics = [];

    // 床・壁・大きな羊（ぶつかる相手）を今の画面サイズで作り直す
    function buildStatic() {
      Composite.remove(engine.world, statics);
      const W = hero.clientWidth, H = hero.clientHeight, t = 400;
      const r = boxInHero(jump);
      statics = [
        Bodies.rectangle(W / 2, H + t / 2, W * 3, t, { isStatic: true }),
        Bodies.rectangle(-t / 2, H / 2, t, H * 6, { isStatic: true }),
        Bodies.rectangle(W + t / 2, H / 2, t, H * 6, { isStatic: true }),
        Bodies.circle(r.x + r.w / 2, r.y + r.h * .46, r.w * .43, { isStatic: true, restitution: .6 })
      ];
      // 見出しの上にも乗れるように
      const h = boxInHero(hero.querySelector('h1'));
      if (h.w) statics.push(Bodies.rectangle(h.x + h.w / 2, h.y + h.h / 2, h.w, h.h, { isStatic: true, chamfer: { radius: 12 } }));
      Composite.add(engine.world, statics);
    }

    // マウスでつまんで投げられる（タッチ端末ではスクロールを優先して無効）
    if (matchMedia('(pointer: fine)').matches) {
      const mouse = Mouse.create(hero);
      ['wheel', 'mousewheel', 'DOMMouseScroll'].forEach(type => mouse.element.removeEventListener(type, mouse.mousewheel));
      const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: .2, render: { visible: false } } });
      mc.collisionFilter.mask = SHEEP;
      Composite.add(engine.world, mc);
    }

    let running = false, visible = true, last = 0;
    function tick(now) {
      const dt = Math.min(32, now - (last || now));
      last = now;
      Engine.update(engine, dt || 16);
      for (const it of items) {
        const { x, y } = it.body.position;
        it.el.style.transform = `translate(${x - it.size / 2}px, ${y - it.size / 2}px) rotate(${it.body.angle}rad)`;
      }
      if (items.length && visible) requestAnimationFrame(tick);
      else { running = false; last = 0; }
    }
    function start() {
      if (!running && items.length && visible) { running = true; requestAnimationFrame(tick); }
    }
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(hero);

    // 位置を測り直すのは、大きさが変わったときだけ（押すたびに測ると反応が遅れる）
    new ResizeObserver(buildStatic).observe(hero);
    new ResizeObserver(buildStatic).observe(jump);
    buildStatic();

    Object.assign(window.HitsujiFX, {
      drop() {
        const W = hero.clientWidth;
        const size = Math.max(56, Math.min(110, W * .075));
        const el = document.createElement('img');
        el.src = lambSrc;
        el.alt = '';
        el.className = 'drop-sheep';
        el.style.setProperty('--s', size + 'px');
        el.draggable = false;
        hero.append(el);
        const body = Bodies.circle(rand(W * .1, W * .9), -size * .4, size * .46, {
          restitution: .5,
          friction: .3,
          density: .002,
          collisionFilter: { category: SHEEP }
        });
        // 待たせないよう、画面のすぐ上から勢いをつけて落とす
        Body.setVelocity(body, { x: rand(-2, 2), y: 9 });
        Body.setAngularVelocity(body, rand(-.2, .2));
        // 小さい羊を軽く押したとき：大きな羊の上なら1匹追加、それ以外はぴょんと跳ねる
        let from = null;
        el.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; });
        el.addEventListener('pointerup', e => {
          if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return;
          from = null;
          // 下にリンクやボタンが隠れていたら、そちらを押したことにする
          const under = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest('.hero a')).find(Boolean);
          if (under) under.click();
          else if (overJump(e)) window.hitsujiPress();
          else Body.setVelocity(body, { x: rand(-3, 3), y: -11 });
        });
        Composite.add(engine.world, body);
        items.push({ el, body, size });
        start();
      },
      clear() {
        const old = items.splice(0);
        old.forEach(it => Composite.remove(engine.world, it.body));
        gsap.to(old.map(it => it.el), {
          scale: 0, opacity: 0, duration: .35, stagger: .03,
          onComplete: () => old.forEach(it => it.el.remove())
        });
      },
      celebrate() {
        // みんなでジャンプ！
        items.forEach(it => Body.setVelocity(it.body, { x: rand(-6, 6), y: rand(-22, -14) }));
        start();
        // 紙吹雪
        const box = hero.getBoundingClientRect();
        for (let i = 0; i < 48; i++) {
          const c = document.createElement('i');
          c.className = 'confetti';
          hero.append(c);
          gsap.fromTo(c,
            { x: box.width / 2, y: box.height * .45, rotation: 0, opacity: 1 },
            {
              x: box.width / 2 + rand(-box.width * .5, box.width * .5),
              y: box.height * .45 + rand(-box.height * .45, box.height * .4),
              rotation: rand(-540, 540),
              opacity: 0,
              duration: rand(1.2, 2),
              ease: 'power2.out',
              onComplete: () => c.remove()
            });
        }
      }
    });
  }

  /* ==========================================================================
     3) スクロールに合わせた動き
     ========================================================================== */
  if (!window.ScrollTrigger) return;

  // 各セクションの大見出し：1文字ずつ下から
  document.querySelectorAll('main section:not(.hero) h2, .end h3').forEach(h => {
    const chars = split(h);
    gsap.from(chars, {
      yPercent: 110,
      opacity: 0,
      rotation: () => rand(-8, 8),
      duration: .6,
      stagger: .035,
      ease: 'back.out(1.8)',
      scrollTrigger: { trigger: h, start: 'top 85%', once: true }
    });
  });

  // 福・羊・心：はんこを押すように回って出る
  gsap.from('.stories b', {
    scale: 0,
    rotation: -200,
    duration: .8,
    stagger: .15,
    ease: 'back.out(2)',
    scrollTrigger: { trigger: '.stories', start: 'top 80%', once: true }
  });

  // 早見表：紙が差し込まれるように
  gsap.from('.paper', {
    y: 80,
    rotation: 4,
    opacity: 0,
    duration: .9,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.paper', start: 'top 85%', once: true }
  });

  // みくじの黒い羊：スクロールで転がってくる
  gsap.fromTo('#draw', { xPercent: -140, rotation: -300 }, {
    xPercent: 0,
    rotation: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.lot', start: 'top bottom', end: 'center 60%', scrub: .8 }
  });


  /* ---- トップ：スクロールすると、大きな羊が縮んでロゴに帰っていく ---- */
  const mm = gsap.matchMedia();
  // 登場アニメーションが終わってから作る（同じ文字を動かすため）
  intro.eventCallback('onComplete', () => { mm.add('(min-width: 901px)', heroScroll); ScrollTrigger.refresh(); });
  function heroScroll() {
    const scene = document.querySelector('.scene');
    const big = jump; // 中の画像は動いているので、動かない枠のほうで測る
    const logo = document.querySelector('.site-head .brand img');
    const headH = document.querySelector('.site-head').offsetHeight;
    // 羊の中心からロゴの中心までの距離と、縮める割合（ページは上に流れていくので、その分を足す）
    let g;
    const geo = () => {
      gsap.set(scene, { clearProps: 'transform' });
      const s = scene.getBoundingClientRect(), b = big.getBoundingClientRect(), l = logo.getBoundingClientRect();
      const travel = hero.offsetHeight;
      g = {
        ox: b.left - s.left + b.width / 2,
        oy: b.top - s.top + b.height / 2,
        dx: (l.left + l.width / 2) - (b.left + b.width / 2),
        dy: (l.top + l.height / 2) - (b.top + b.height / 2 + window.scrollY) + travel,
        k: l.width / b.width
      };
    };
    geo();
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top ' + headH,
        end: 'bottom ' + headH,
        scrub: .6,
        invalidateOnRefresh: true,
        onRefreshInit: geo
      }
    });
    tl.to(heroChars, {
        yPercent: () => rand(-220, -100),
        xPercent: () => rand(-60, 60),
        rotation: () => rand(-90, 90),
        opacity: 0,
        stagger: { each: .015, from: 'random' },
        duration: .5,
        ease: 'power2.in'
      }, 0)
      .to('.hero-copy small, .hero-side, .poke', { opacity: 0, y: -40, ease: 'power1.in', duration: .3 }, 0)
      .to(scene, {
        x: () => g.dx,
        y: () => g.dy,
        scale: () => g.k,
        rotation: 360,
        transformOrigin: () => g.ox + 'px ' + g.oy + 'px',
        ease: 'power1.inOut',
        duration: 1
      }, 0)
      .to(scene, { opacity: 0, duration: .05 }, .97)
      .fromTo(logo, { scale: 1 }, { scale: 1.4, yoyo: true, repeat: 1, duration: .04, ease: 'power1.out' }, .97);
    return () => gsap.set([scene, logo], { clearProps: 'all' });
  }
  // スマホ：固定せず、羊が少し回りながら小さくなるだけ
  mm.add('(max-width: 900px)', () => {
    gsap.to('.scene', {
      scale: .7, rotation: 20, opacity: .4, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .5 }
    });
  });

  /* ---- 黒とピンクの面：角丸のカードから画面いっぱいに広がる ---- */
  document.querySelectorAll('.year, .lot').forEach(sec => {
    gsap.fromTo(sec,
      { clipPath: 'inset(6% 7% 6% 7% round 48px)' },
      {
        clipPath: 'inset(0% 0% 0% 0% round 0px)',
        ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top 95%', end: 'top 25%', scrub: .5 }
      });
  });

  /* ---- 合言葉：「はみ出」の3文字だけが、列から少しはみ出す（ほかの文字は動かさない） ---- */
  const motto = document.querySelector('.end h3');
  if (motto) {
    const chars = [...motto.querySelectorAll('.char')];
    const text = chars.map(c => c.textContent).join('');
    const at = text.indexOf('はみ出');
    if (at >= 0) {
      const out = chars.slice(at, at + 3);
      out.forEach(c => c.classList.add('hami'));
      gsap.to(out, {
        yPercent: i => [-38, -52, -30][i],
        rotation: i => [-6, 4, 8][i],
        ease: 'none',
        scrollTrigger: {
          trigger: motto,
          start: 'top 80%',
          end: 'center 40%',
          scrub: .6,
          toggleClass: { targets: motto, className: 'is-out' }
        }
      });
    }
  }

  /* ---- 答えの出方：上から順に、紙をすっと引き出すように見せる ---- */
  let refreshing = null;
  const refreshSoon = () => {
    refreshing && refreshing.kill();
    refreshing = gsap.delayedCall(1.2, () => ScrollTrigger.refresh());
  };
  // 文字やボタン：少し下から、順番に
  const rise = (nodes, delay = 0) => nodes.length && gsap.from(nodes, {
    y: 14, autoAlpha: 0, duration: .45, delay, stagger: .06, ease: 'power2.out', clearProps: 'transform,opacity,visibility'
  });
  // カード：上から下へ引き出す
  const pull = (canvas, delay = 0) => gsap.fromTo(canvas,
    { clipPath: 'inset(0% 0% 100% 0%)', y: -18 },
    { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: .75, delay, ease: 'power3.inOut', clearProps: 'clipPath,transform' });

  // 診断
  const panel = document.querySelector('#questions');
  let panelH = panel.offsetHeight;
  new ResizeObserver(() => { if (!gsap.isTweening(panel)) panelH = panel.offsetHeight; }).observe(panel);
  new MutationObserver(() => {
    const canvas = panel.querySelector('canvas');
    gsap.killTweensOf(panel);
    gsap.set(panel, { clearProps: 'height,overflow' });
    const to = panel.offsetHeight;
    // 枠の高さがいきなり変わらないように、なめらかにつなぐ
    gsap.fromTo(panel, { height: panelH, overflow: 'hidden' }, {
      height: to, duration: canvas ? .6 : .35, ease: 'power2.inOut', clearProps: 'height,overflow',
      onComplete: () => { panelH = to; refreshSoon(); }
    });
    if (canvas) {
      const box = canvas.parentElement;
      rise([...panel.children].filter(n => n.matches('h3, h3 + p')));
      pull(canvas, .2);
      rise([...box.querySelectorAll('.btn'), ...panel.querySelectorAll(':scope > .goods, :scope > .btn')], .75);
    } else rise([...panel.children]);
    // 枠の上がヘッダーに隠れていたら、見える位置まで戻す
    const top = panel.getBoundingClientRect().top, head = document.querySelector('.site-head').offsetHeight;
    if (top < head) scrollTo({ top: scrollY + top - head - 20, behavior: 'smooth' });
  }).observe(panel, { childList: true });

  // 生まれ年チェック（年男・年女の切り替えでは、カードだけを出し直す）
  const answer = document.querySelector('#answer');
  new MutationObserver(list => {
    const canvas = answer.querySelector('canvas');
    if (list.some(m => m.target === answer)) {
      rise([...answer.children].filter(n => !n.contains(canvas)));
      refreshSoon();
    }
    if (canvas) {
      pull(canvas, .15);
      rise([...canvas.parentElement.querySelectorAll('.btn')], .7);
    }
  }).observe(answer, { childList: true, subtree: true });

  // おみくじ：羊がぶるっと震えて、文字がはんこのように1つずつ押される
  const luck = document.querySelector('#luck'), drawImg = document.querySelector('#draw img');
  gsap.set(drawImg, { transformOrigin: '50% 100%' });
  new MutationObserver(() => {
    const b = luck.querySelector('b');
    if (!b || b.firstElementChild) return;
    b.innerHTML = [...b.textContent].map(ch => '<span class="char">' + ch + '</span>').join('');
    gsap.killTweensOf(drawImg);
    gsap.timeline()
      .set(drawImg, { rotation: 0, scaleX: 1, scaleY: 1 })
      .to(drawImg, { keyframes: { rotation: [0, -5, 5, -4, 3, 0] }, duration: .45, ease: 'none' })
      .to(drawImg, { scaleX: 1.05, scaleY: .93, duration: .08 })
      .to(drawImg, { scaleX: 1, scaleY: 1, duration: .6, ease: 'elastic.out(1, .45)' });
    gsap.from(b.children, { scale: 1.7, autoAlpha: 0, duration: .28, delay: .4, stagger: .16, ease: 'power3.in' });
    rise([...luck.children].slice(1), .9);
    refreshSoon();
  }).observe(luck, { childList: true });
})();
