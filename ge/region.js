// Keep all regional behavior on this subclass. Lazy mixins still install on the base class.
export function createController(Base, region) {
  return class GeorgiaAtlas extends Base {
    constructor() {
      // The shared search and API mixins read lore from the page global.
      window.ATLAS_LORE_DATA = {
        GUQIN_TRACKS: window.ATLAS_LORE_DATA?.GUQIN_TRACKS,
        CHINESE_ERA_SPANS: [],
      };
      super({
        DYNASTY_DATA: region.dynasties,
        ATLAS_SNAPSHOTS: region.snapshots,
        ATLAS_FULL_SNAPSHOTS_LOADED: true,
        ATLAS_LORE_DETAIL_LOADED: true,
        ATLAS_PROJECTOR: new window.MercatorProjector(1000, 700, region.bounds),
        ATLAS_INITIAL_YEAR: region.initialYear,
        HYDRO_DATA: region.hydro,
      });
    }

    _bindDom() {
      super._bindDom();
      const { west, south, east, north } = region.bounds;
      const [x, y] = this.projector.toScreen(west, north);
      const [right, bottom] = this.projector.toScreen(east, south);
      const relief = this._id('terrain-relief-img');
      relief.setAttribute('data-href', region.terrain);
      relief.setAttribute('href', region.terrain);
      relief.removeAttribute('data-href-mobile');
      for (const el of [relief, ...this.grpTerrain.querySelectorAll('rect')]) {
        for (const [name, value] of Object.entries({ x, y, width: right - x, height: bottom - y })) {
          el.setAttribute(name, value);
        }
      }
      this.grpTerrain.before(this._svgNode('path', {
        d: this.projector.shapeToSvgPath(region.land, false),
        fill: 'var(--province-fill)',
        'pointer-events': 'none',
      }));
      for (const id of ['chk-prefectures', 'chk-corridors', 'chk-provinces', 'chk-prov-names']) {
        const input = this._id(id);
        input.checked = false;
        input.closest('label').classList.add('is-hidden');
      }
      for (const id of ['act-challenge', 'lnk-dynasty-topic', 'lnk-more-story', 'seo-atlas-directory']) {
        this._id(id)?.classList.add('is-hidden');
      }
      this._id('inp-year').min = this.minYear;
      this._id('inp-year').max = this.maxYear;
      this._id('scrubber-track').setAttribute('aria-valuemin', this.minYear);
      this._id('scrubber-track').setAttribute('aria-valuemax', this.maxYear);
    }

    _getDefaultCamera() {
      const aspect = this._getViewportAspect();
      const portrait = this._isMobileViewport() && window.innerWidth < window.innerHeight;
      const w = portrait ? 740 : Math.max(1000, 730 / aspect);
      const h = w * aspect;
      return { x: (1000 - w) / 2, y: (700 - h) / 2, w, h, zoom: 1000 / w };
    }

    // Only the base relief is available for this region.
    _terrainReady() { return false; }
    // The upstream directory and milestone citations describe the China dataset.
    _syncSeoDirectoryLocale() {}
    _syncMilestoneSource() {}

    _highlightCurrentMilestone(dynasty) {
      super._highlightCurrentMilestone(dynasty);
      // Keep the era introduction visible when first opening the modern era.
      if (!this._bootDone && this._chronicleScrollRaf) {
        cancelAnimationFrame(this._chronicleScrollRaf);
        this._chronicleScrollRaf = null;
      }
    }

    _setEnglishLocale(locale) {
      super._setEnglishLocale(locale);
      // The regional glossary alone must not mark the shared UI dictionary as loaded.
      this.enLocale = {
        ...locale,
        dict: { ...locale.dict, ...region.english.dict },
        dynasties: region.english.dynasties,
      };
    }

    formatEraLabel(year, dynasty) {
      return dynasty ? this.dynastyName(dynasty) : '';
    }

    _urlStateParams() {
      const params = super._urlStateParams();
      params.set('atlas', region.key);
      return params;
    }

    _syncDocumentSeoMeta() {
      const name = this.locale === 'en' ? region.name.en : this._zh(region.name.zh);
      document.title = `${name} · ${this.uiStr('brand_seal', '江山时序')}`;
      this._id('lnk-canonical').href = `./?atlas=${region.key}`;
      this._id('meta-description').content = name;
    }

    applyLocale(opts) {
      super.applyLocale(opts);
      const en = this.locale === 'en';
      const home = this._id('act-home');
      const url = new URL(home.href);
      url.searchParams.set('atlas', region.key);
      home.href = url.href;
      this._id('txt-subtitle').textContent = en ? region.subtitle.en : this._zh(region.subtitle.zh);
      this.svg.setAttribute('aria-label', en ? region.name.en : this._zh(region.name.zh));
      for (const id of ['map-search-box', 'inp-map-search']) {
        this._id(id).setAttribute('aria-label', this._searchPlaceholder());
      }
      const sources = this._id('lnk-disclaimer-about');
      sources.href = region.sourcesUrl;
      sources.textContent = en ? 'Map sources' : this._zh('地图来源');
      this._id('txt-disclaimer').textContent = en
        ? 'Historical borders are approximate.' : this._zh('历史疆域为近似范围。');
    }

    _searchPlaceholder() {
      return this.locale === 'en' ? 'Search places, events, eras' : this._zh('搜古今地名 / 史事 / 时代');
    }

    _getSearchSampleQueries() {
      return this.locale === 'en' ? ['Tbilisi', 'Batumi', '1205'] : ['第比利斯', '巴统', '1205'].map((s) => this._zh(s));
    }

    _ensureSearchIndex() {
      // The shared index also unconditionally includes Silk Road routes and China quizzes.
      if (!this.searchIndex) {
        this.searchIndex = super._ensureSearchIndex().filter(({ kind }) =>
          ['dynasty', 'city', 'event'].includes(kind)
        );
      }
      return this.searchIndex;
    }

    _renderLegendBox(snap) {
      super._renderLegendBox(snap);
      if (!snap.reference || this.mapKey.querySelector('.key-source')) return;
      const heading = this.mapKey.querySelector('.key-heading');
      if (heading && snap.note) heading.title = this.trTerm(snap.note);
      const { year, sources, approximate } = snap.reference;
      const credit = document.createElement('div');
      credit.className = 'key-source';
      const text = this.locale === 'en' ? 'Reference' : this._zh('参考边界');
      const dashed = !approximate ? '' : this.locale === 'en' ? ' · dashed ≈ approximate' : this._zh(' · 虚线为近似范围');
      credit.textContent = `${text} · ${this.formatYear(year)} · ${sources.map((name) => this.trTerm(name)).join(' · ')}${dashed}`;
      this.mapKey.appendChild(credit);
    }
  };
}
