(function() {
  const CACHE_PREFIX = 'bakaafk_widget_v4_';

  function readCache(key, ttlMs) {
    try {
      const raw = sessionStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.ts !== 'number') return null;
      if (Date.now() - parsed.ts > ttlMs) return null;
      return parsed.value;
    } catch {
      return null;
    }
  }

  function writeCache(key, value) {
    try {
      sessionStorage.setItem(
        CACHE_PREFIX + key,
        JSON.stringify({ ts: Date.now(), value })
      );
    } catch {
      // Ignore storage quota or private mode failures
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function formatNumber(num) {
    if (typeof num !== 'number' || Number.isNaN(num)) return '-';
    return num.toLocaleString('en-US');
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return '';
    const diffMs = Date.now() - new Date(isoString).getTime();
    if (Number.isNaN(diffMs) || diffMs < 0) return '';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    const months = Math.floor(days / 30);
    return `${months}mo ago`;
  }

  // =========================================================
  // Widget 1: osu! Live Profile & 5–10 Recent Plays (std + mania)
  // =========================================================
  function initOsuWidget() {
    const contentEl = document.getElementById('osuContent');
    const userLabelEl = document.getElementById('osuUserLabel');
    const profileLinkEl = document.getElementById('osuProfileLink');
    const tabButtons = Array.from(document.querySelectorAll('.osu-tab[data-osu-mode]'));
    if (!contentEl || tabButtons.length === 0 || typeof config === 'undefined' || !config.osu) return;

    const userId = config.osu.userId || '21946517';
    const apiBase = config.api_base || 'https://cntter.vercel.app/api';
    let currentMode = config.osu.defaultMode || 'osu';
    let requestToken = 0;

    function setActiveTab(mode) {
      currentMode = mode;
      tabButtons.forEach((btn) => {
        const isActive = btn.dataset.osuMode === mode;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
      if (profileLinkEl) {
        profileLinkEl.href = `https://osu.ppy.sh/users/${userId}/${mode}`;
      }
    }

    function renderFallback(mode, unconfigured) {
      clearNode(contentEl);
      const wrap = el('div', 'osu-fallback');
      const modeName = mode === 'mania' ? 'osu!mania' : 'osu!standard';
      const title = el('div', 'osu-fallback-title', `${modeName} • BakaAfk`);
      const desc = el(
        'div',
        'osu-fallback-desc',
        unconfigured
          ? 'Thêm OSU_CLIENT_ID & OSU_CLIENT_SECRET vào Vercel để hiển thị rank, PP và recent play trực tiếp.'
          : 'Không thể tải dữ liệu osu! lúc này. Xem trực tiếp trên hồ sơ osu!.'
      );
      const link = el('a', 'osu-fallback-btn', `Mở hồ sơ ${modeName}`);
      link.href = `https://osu.ppy.sh/users/${userId}/${mode}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      wrap.append(title, desc, link);
      contentEl.appendChild(wrap);
    }

    function buildPlayRow(play, profileUrl) {
      const playCard = el('a', 'osu-play');
      playCard.href = play.beatmapUrl || profileUrl;
      playCard.target = '_blank';
      playCard.rel = 'noopener noreferrer';

      if (play.coverUrl) {
        const cover = el('img', 'osu-play-cover');
        cover.src = play.coverUrl;
        cover.alt = play.title;
        cover.loading = 'lazy';
        cover.addEventListener('error', () => {
          cover.style.display = 'none';
        });
        playCard.appendChild(cover);
      }

      const meta = el('div', 'osu-play-meta');
      const titleEl = el('div', 'osu-play-title', play.title);
      const subParts = [];
      if (play.version) subParts.push(`[${play.version}]`);
      if (play.stars) subParts.push(`${play.stars}★`);
      if (play.mods && play.mods.length > 0) subParts.push(`+${play.mods.join('')}`);
      const timeAgo = formatRelativeTime(play.createdAt);
      if (timeAgo) subParts.push(timeAgo);
      const subEl = el('div', 'osu-play-sub', subParts.join(' • '));

      meta.append(titleEl, subEl);

      const scoreRight = el('div', 'osu-play-score');
      const gradeKey = String(play.rank || 'D').replace(/H$/, '');
      const grade = el('span', 'osu-grade', play.rank);
      grade.dataset.grade = gradeKey;

      const nums = el('div', 'osu-play-nums');
      const ppText = play.pp !== null ? `${play.pp} pp` : `${play.accuracy}%`;
      nums.append(
        el('div', 'osu-play-pp', ppText),
        el('div', 'osu-play-acc', play.pp !== null ? `${play.accuracy}%` : (play.passed ? 'Passed' : 'Failed'))
      );

      scoreRight.append(grade, nums);
      playCard.append(meta, scoreRight);
      return playCard;
    }

    function renderOsuData(data, mode) {
      if (!data || !data.success || !data.user) {
        renderFallback(mode, data && data.configured === false);
        return;
      }

      const { user } = data;
      if (userLabelEl && user.username) {
        const lvlText = user.level ? ` • Lv.${user.level}` : '';
        userLabelEl.textContent = `${user.username}${lvlText}`;
      }
      if (profileLinkEl && user.profileUrl) {
        profileLinkEl.href = user.profileUrl;
      }

      clearNode(contentEl);

      // 4 Stat Tiles
      const statsGrid = el('div', 'osu-stats');
      const statItems = [
        {
          label: 'Global Rank',
          value: user.globalRank ? `#${formatNumber(user.globalRank)}` : '-',
        },
        {
          label: user.countryCode ? `${user.countryCode} Rank` : 'Country',
          value: user.countryRank ? `#${formatNumber(user.countryRank)}` : '-',
        },
        {
          label: 'Performance',
          value: `${formatNumber(user.pp)} pp`,
        },
        {
          label: 'Accuracy',
          value: `${user.accuracy}%`,
        },
      ];

      statItems.forEach((item) => {
        const tile = el('div', 'osu-stat-tile');
        tile.append(
          el('div', 'osu-stat-label', item.label),
          el('div', 'osu-stat-value', item.value)
        );
        statsGrid.appendChild(tile);
      });

      contentEl.appendChild(statsGrid);

      const recentList = Array.isArray(data.recentPlays) && data.recentPlays.length > 0
        ? data.recentPlays
        : (data.recentPlay ? [data.recentPlay] : []);
      const topList = Array.isArray(data.topPlays) && data.topPlays.length > 0
        ? data.topPlays
        : (data.topPlay ? [data.topPlay] : []);

      const plays = recentList.length > 0 ? recentList : topList;
      const playKind = recentList.length > 0 ? 'Recent Plays' : 'Top Plays';

      if (plays.length > 0) {
        const playsHeader = el('div', 'osu-plays-header');
        playsHeader.append(
          el('span', 'osu-plays-title', `${playKind} (${plays.length})`),
          el('span', 'osu-plays-count', `${formatNumber(user.playCount)} plays`)
        );
        contentEl.appendChild(playsHeader);

        const listEl = el('div', 'osu-plays-list');
        let expanded = false;

        function renderPlaysSubset() {
          clearNode(listEl);
          const visible = expanded ? plays : plays.slice(0, 5);
          visible.forEach((p) => listEl.appendChild(buildPlayRow(p, user.profileUrl)));
        }

        renderPlaysSubset();
        contentEl.appendChild(listEl);

        if (plays.length > 5) {
          const toggleBtn = el('button', 'osu-more-btn', `Xem thêm (${plays.length - 5})`);
          toggleBtn.type = 'button';
          toggleBtn.addEventListener('click', () => {
            expanded = !expanded;
            toggleBtn.textContent = expanded ? 'Thu gọn' : `Xem thêm (${plays.length - 5})`;
            renderPlaysSubset();
          });
          contentEl.appendChild(toggleBtn);
        }
      } else {
        contentEl.appendChild(
          el('div', 'osu-play-empty', `Playcount: ${formatNumber(user.playCount)} • Chưa có score gần đây`)
        );
      }
    }

    async function loadOsuMode(mode) {
      const token = ++requestToken;
      setActiveTab(mode);

      const cacheKey = `osu_${userId}_${mode}`;
      const cached = readCache(cacheKey, 2 * 60 * 1000);
      if (cached) {
        renderOsuData(cached, mode);
        return;
      }

      clearNode(contentEl);
      contentEl.appendChild(el('div', 'widget-placeholder', `Đang tải ${mode === 'mania' ? 'osu!mania' : 'osu!std'}...`));

      try {
        const res = await fetch(`${apiBase}/osu?mode=${encodeURIComponent(mode)}&userId=${encodeURIComponent(userId)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (token !== requestToken) return;
        if (data.success) {
          writeCache(cacheKey, data);
        }
        renderOsuData(data, mode);
      } catch (err) {
        console.error('osu! widget error:', err);
        if (token !== requestToken) return;
        renderFallback(mode, false);
      }
    }

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.osuMode;
        if (mode && mode !== currentMode) {
          loadOsuMode(mode);
        }
      });
    });

    loadOsuMode(currentMode);
  }

  // =========================================================
  // Widget 3: Pat Mahiru Interactive Counter
  // =========================================================
  function initPatWidget() {
    const countEl = document.getElementById('patCount');
    const syncNoteEl = document.getElementById('patSyncNote');
    const buttonEl = document.getElementById('patButton');
    const avatarEl = document.querySelector('.pat-avatar');
    const particlesEl = document.getElementById('patParticles');
    if (!countEl || !buttonEl) return;

    const LOCAL_KEY = 'bakatannn_pat_local';
    const apiBase = (typeof config !== 'undefined' && config.api_base) ? config.api_base : 'https://cntter.vercel.app/api';
    const counterKey = (typeof config !== 'undefined' && config.pat && config.pat.counterKey) ? config.pat.counterKey : 'pat';

    let currentCount = 0;
    let isRemoteReady = false;
    let pendingUps = 0;
    let isFlushing = false;

    function getLocalCount() {
      try {
        const val = parseInt(localStorage.getItem(LOCAL_KEY) || '0', 10);
        return Number.isNaN(val) ? 0 : val;
      } catch {
        return 0;
      }
    }

    function setLocalCount(val) {
      try {
        localStorage.setItem(LOCAL_KEY, String(val));
      } catch {
        // Ignore storage error
      }
    }

    function renderCount(val, isLocalMode) {
      currentCount = val;
      countEl.textContent = formatNumber(val);
      if (syncNoteEl) {
        syncNoteEl.textContent = isLocalMode ? '(local)' : '';
      }
    }

    function spawnHeartParticle() {
      if (avatarEl) {
        avatarEl.classList.remove('is-patted');
        void avatarEl.offsetWidth;
        avatarEl.classList.add('is-patted');
      }
      if (!particlesEl) return;
      const heart = el('span', 'pat-heart', '+1 ♥');
      const offsetX = Math.round((Math.random() - 0.5) * 32);
      heart.style.left = `calc(50% + ${offsetX}px)`;
      particlesEl.appendChild(heart);
      setTimeout(() => {
        if (heart.parentNode) heart.parentNode.removeChild(heart);
      }, 850);
    }

    async function flushPatUps() {
      if (isFlushing || pendingUps <= 0) return;
      isFlushing = true;
      try {
        while (pendingUps > 0) {
          pendingUps--;
          const res = await fetch(`${apiBase}/stats?counter=${encodeURIComponent(counterKey)}&action=up`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (data && data.success) {
            isRemoteReady = true;
            const serverVal = typeof data.up_count === 'number' ? data.up_count : currentCount;
            const merged = Math.max(currentCount, serverVal);
            setLocalCount(merged);
            renderCount(merged, false);
          } else {
            isRemoteReady = false;
            pendingUps = 0;
            renderCount(currentCount, true);
            break;
          }
        }
      } catch (err) {
        console.error('Pat sync error:', err);
        pendingUps = 0;
        isRemoteReady = false;
        renderCount(currentCount, true);
      } finally {
        isFlushing = false;
      }
    }

    (async () => {
      const localBackup = getLocalCount();
      try {
        const res = await fetch(`${apiBase}/stats?counter=${encodeURIComponent(counterKey)}&action=get`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data && data.success) {
          isRemoteReady = true;
          const val = Math.max(localBackup, data.up_count || 0);
          setLocalCount(val);
          renderCount(val, false);
        } else {
          isRemoteReady = false;
          renderCount(localBackup, true);
        }
      } catch {
        isRemoteReady = false;
        renderCount(localBackup, true);
      }
    })();

    buttonEl.addEventListener('click', () => {
      const next = currentCount + 1;
      setLocalCount(next);
      renderCount(next, !isRemoteReady);
      spawnHeartParticle();

      if (isRemoteReady) {
        pendingUps++;
        flushPatUps();
      }
    });
  }

  // =========================================================
  // Widget 4: MyAnimeList Manga Mini Card (via Vercel /api/mal)
  // =========================================================
  function initMalWidget() {
    const statsEl = document.getElementById('malStats');
    const updatesEl = document.getElementById('malUpdates');
    const profileLinkEl = document.getElementById('malProfileLink');
    if (!statsEl || !updatesEl || typeof config === 'undefined' || !config.mal) return;

    const username = config.mal.username || 'BakaAfk';
    const mediaType = config.mal.type === 'anime' ? 'anime' : 'manga';
    const defaultVisible = typeof config.mal.defaultVisible === 'number' ? config.mal.defaultVisible : 5;
    const limit = typeof config.mal.limit === 'number' ? config.mal.limit : 15;
    const apiBase = config.api_base || 'https://cntter.vercel.app/api';
    const profileUrl = mediaType === 'manga'
      ? `https://myanimelist.net/mangalist/${encodeURIComponent(username)}`
      : `https://myanimelist.net/animelist/${encodeURIComponent(username)}`;

    if (profileLinkEl) {
      profileLinkEl.href = profileUrl;
    }

    function buildMalRow(item) {
      const row = el('a', 'mal-item');
      row.href = item.url || profileUrl;
      row.target = '_blank';
      row.rel = 'noopener noreferrer';

      if (item.imageUrl) {
        const thumb = el('img', 'mal-thumb');
        thumb.src = item.imageUrl;
        thumb.alt = item.title || 'Cover';
        thumb.loading = 'lazy';
        thumb.referrerPolicy = 'no-referrer';
        thumb.width = 40;
        thumb.height = 56;
        thumb.addEventListener('error', () => {
          thumb.style.display = 'none';
        });
        row.appendChild(thumb);
      }

      const info = el('div', 'mal-item-info');
      const title = el('div', 'mal-item-title', item.title || 'Untitled');

      const unit = item.unit || (mediaType === 'manga' ? 'ch' : 'ep');
      const seen = typeof item.progress === 'number'
        ? item.progress
        : (typeof item.episodesSeen === 'number' ? item.episodesSeen : 0);
      const total = typeof item.total === 'number' && item.total > 0
        ? item.total
        : (typeof item.episodesTotal === 'number' && item.episodesTotal > 0 ? item.episodesTotal : null);

      const statusText = item.status || 'Updated';
      const statusParts = [statusText];
      if (total !== null) {
        statusParts.push(`${seen}/${total} ${unit}`);
      } else if (seen > 0) {
        statusParts.push(`${seen} ${unit}`);
      }
      if (item.score && item.score > 0) {
        statusParts.push(`★ ${item.score}`);
      }
      const metaLine = el('div', 'mal-item-meta', statusParts.join(' • '));

      const barTrack = el('div', 'mal-progress-track');
      const barFill = el('div', 'mal-progress-fill');
      let pct = 0;
      if (statusText.toLowerCase() === 'completed') {
        pct = 100;
      } else if (total) {
        pct = Math.min(100, Math.round((seen / total) * 100));
      } else if (seen > 0) {
        pct = 45;
      }
      barFill.style.width = `${pct}%`;
      barTrack.appendChild(barFill);

      info.append(title, metaLine, barTrack);
      row.appendChild(info);
      return row;
    }

    function renderMal(payload) {
      clearNode(statsEl);
      clearNode(updatesEl);

      const list = payload && Array.isArray(payload.updates) ? payload.updates : [];
      const hasStats = payload && payload.stats;

      if (!payload || !payload.success || (!hasStats && list.length === 0)) {
        statsEl.style.display = 'none';
        const noteText = payload && payload.configured === false
          ? 'Public Jikan API đã ngừng hoạt động — thêm MAL_CLIENT_ID trên Vercel để hiện đầy đủ stats.'
          : 'Không tải được dữ liệu MyAnimeList lúc này.';
        const msg = el('div', 'widget-placeholder', noteText);
        const btn = el('a', 'osu-fallback-btn', `Mở ${mediaType === 'manga' ? 'Manga List' : 'Anime List'}`);
        btn.href = profileUrl;
        btn.target = '_blank';
        btn.rel = 'noopener noreferrer';
        updatesEl.append(msg, btn);
        return;
      }

      if (profileLinkEl && payload.profileUrl) {
        profileLinkEl.href = payload.profileUrl;
      }

      if (hasStats) {
        statsEl.style.display = '';
        const st = payload.stats;
        const progressLabel = mediaType === 'manga' ? 'Chapters' : 'Episodes';
        const progressVal = typeof st.progressTotal === 'number' ? st.progressTotal : (st.episodes ?? 0);
        const statItems = [
          { label: 'Completed', value: formatNumber(st.completed ?? 0) },
          { label: progressLabel, value: formatNumber(progressVal) },
          { label: 'Mean', value: typeof st.meanScore === 'number' ? st.meanScore.toFixed(2) : '-' },
        ];

        statItems.forEach((item) => {
          const tile = el('div', 'mal-stat-tile');
          tile.append(
            el('div', 'mal-stat-value', item.value),
            el('div', 'mal-stat-label', item.label)
          );
          statsEl.appendChild(tile);
        });
      } else {
        statsEl.style.display = 'none';
      }

      if (list.length === 0) {
        updatesEl.appendChild(el('div', 'mal-empty', `Chưa có cập nhật ${mediaType} gần đây.`));
        return;
      }

      const listWrap = el('div', 'mal-items-list');
      let expanded = false;

      function renderMalSubset() {
        clearNode(listWrap);
        const visible = expanded ? list : list.slice(0, defaultVisible);
        visible.forEach((item) => listWrap.appendChild(buildMalRow(item)));
      }

      renderMalSubset();
      updatesEl.appendChild(listWrap);

      if (list.length > defaultVisible) {
        const toggleBtn = el('button', 'mal-more-btn', `Xem thêm (${list.length - defaultVisible})`);
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', () => {
          expanded = !expanded;
          toggleBtn.textContent = expanded ? 'Thu gọn' : `Xem thêm (${list.length - defaultVisible})`;
          renderMalSubset();
        });
        updatesEl.appendChild(toggleBtn);
      }
    }

    (async () => {
      const cacheKey = `mal_${username}_${mediaType}_${limit}`;
      const cached = readCache(cacheKey, 10 * 60 * 1000);
      if (cached) {
        renderMal(cached);
        return;
      }

      try {
        const params = new URLSearchParams({
          username,
          type: mediaType,
          limit: String(limit),
        });
        const res = await fetch(`${apiBase}/mal?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data && data.success) {
          writeCache(cacheKey, data);
        }
        renderMal(data);
      } catch (err) {
        console.error('MAL widget error:', err);
        renderMal(null);
      }
    })();
  }

  // =========================================================
  // Widget 6: GitHub Repo Stars/Forks + 16w Heatmap + Activities
  // =========================================================
  function initGithubWidgets() {
    const username = (typeof config !== 'undefined' && config.github && config.github.username)
      ? config.github.username
      : 'BakaAfk';
    const weeks = (typeof config !== 'undefined' && config.github && config.github.weeks)
      ? config.github.weeks
      : 16;
    const apiBase = (typeof config !== 'undefined' && config.api_base)
      ? config.api_base
      : 'https://cntter.vercel.app/api';

    const projectCards = Array.from(document.querySelectorAll('.project[data-repo]'));
    const repoNames = projectCards.map((c) => c.dataset.repo).filter(Boolean);

    const heatmapEl = document.getElementById('ghHeatmap');
    const totalEl = document.getElementById('ghTotal');
    const activitiesEl = document.getElementById('ghActivities');

    function renderGithub(data) {
      if (!data || !data.success) {
        if (totalEl) totalEl.textContent = 'GitHub';
        if (heatmapEl && heatmapEl.children.length === 0) {
          heatmapEl.appendChild(el('div', 'widget-placeholder', 'Không tải được heatmap lúc này.'));
        }
        if (activitiesEl) {
          clearNode(activitiesEl);
          activitiesEl.textContent = 'Không tải được hoạt động GitHub.';
        }
        return;
      }

      // 1. Hydrate sidebar project stars/forks
      if (data.repos) {
        projectCards.forEach((card) => {
          const repo = card.dataset.repo;
          const info = repo ? data.repos[repo] : null;
          if (!info) return;
          const starEl = card.querySelector('.star');
          const forkEl = card.querySelector('.fork');
          if (starEl && typeof info.stars === 'number') starEl.textContent = formatNumber(info.stars);
          if (forkEl && typeof info.forks === 'number') forkEl.textContent = formatNumber(info.forks);
        });
      }

      // 2. Render 16-week flat heatmap
      if (heatmapEl) {
        clearNode(heatmapEl);
        const days = Array.isArray(data.contributions) ? data.contributions : [];
        if (days.length === 0) {
          heatmapEl.appendChild(el('div', 'widget-placeholder', 'Không có dữ liệu đóng góp.'));
        } else {
          days.forEach((day) => {
            const count = typeof day.count === 'number' ? day.count : 0;
            const cell = el('span', 'gh-cell');
            const lvl = Math.max(0, Math.min(4, Number(day.level || 0)));
            cell.dataset.level = String(lvl);
            cell.title = `${day.date}: ${count} contribution${count === 1 ? '' : 's'}`;
            heatmapEl.appendChild(cell);
          });
        }
        if (totalEl) {
          const total = typeof data.totalPeriod === 'number' ? data.totalPeriod : 0;
          totalEl.textContent = `${formatNumber(total)} contribs`;
        }
      }

      // 3. Render newest 3 activities
      if (activitiesEl) {
        clearNode(activitiesEl);
        const items = Array.isArray(data.recentActivities) ? data.recentActivities : [];
        if (items.length === 0) {
          activitiesEl.appendChild(el('div', 'widget-placeholder', 'Chưa có hoạt động công khai gần đây.'));
          return;
        }

        items.slice(0, 3).forEach((item) => {
          const row = el('div', 'gh-activity-item');
          const badge = el('span', 'gh-activity-badge', item.kind || 'Activity');

          const link = el('a', 'gh-activity-link');
          link.href = item.url || `https://github.com/${encodeURIComponent(username)}`;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          const shortRepo = (item.repo || '').replace(`${username}/`, '');
          link.textContent = shortRepo && shortRepo !== username
            ? `${shortRepo}: ${item.message}`
            : item.message;

          const time = el('span', 'gh-activity-time', formatRelativeTime(item.createdAt));
          row.append(badge, link, time);
          activitiesEl.appendChild(row);
        });
      }
    }

    (async () => {
      const cacheKey = `gh_${username}_${weeks}`;
      const cached = readCache(cacheKey, 2 * 60 * 1000);
      if (cached) {
        renderGithub(cached);
        return;
      }

      try {
        const params = new URLSearchParams({
          username,
          weeks: String(weeks),
          repos: repoNames.join(','),
        });
        const res = await fetch(`${apiBase}/github?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data && data.success) {
          writeCache(cacheKey, data);
        }
        renderGithub(data);
      } catch (err) {
        console.error('GitHub widget error:', err);
        renderGithub(null);
      }
    })();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initOsuWidget();
    initPatWidget();
    initMalWidget();
    initGithubWidgets();
  });
})();
