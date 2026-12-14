// ==UserScript==
// @name         GitHub 我的仓库 Issues 与 PR 扫描器
// @name:en      GitHub Issue and PR Scanner
// @name:zh-CN   GitHub 我的仓库 Issues 与 PR 扫描器
// @name:ja      GitHub Issue・PR スキャナー
// @namespace    Schwi
// @version      1.0.0
// @description  Count issues and pull requests in your GitHub repositories and browse filtered results by page.
// @description:zh-CN  读取登录用户仓库的 Issues 与 Pull Requests 数量，按条件分页查看明细。
// @description:ja     自分の GitHub リポジトリの Issue と PR の件数を確認し、絞り込んだ結果をページごとに表示します。
// @contributionURL https://afdian.com/@Schwi
// @match        https://github.com/*
// @noframes
// @require      https://update.greasyfork.org/scripts/597988/2001408/Shadow%20DOM%20Dialog%20Utility.js
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(async function () {
  'use strict';

  const REPOSITORIES_PER_PAGE = 20;
  const SEARCH_LIMIT = 1000;
  const MAX_CONCURRENT_COUNTS = 3;
  const DETAIL_CACHE_SIZE = 24;
  const ACCOUNT_PATTERN = /^[\w-]+$/;
  const TYPE_LABELS = { issue: 'issues', pr: 'pr' };
  const ITEM_STATE_LABELS = { open: 'stateOpen', closed: 'stateClosed', merged: 'stateMerged', draft: 'stateDraft' };
  const STATE_QUERIES = { open: 'is:open', closed: 'is:closed', merged: 'is:merged', draft: 'is:open draft:true', all: '' };

  const LANGUAGE_SETTING = 'scannerLanguage';
  const I18N = {
    "fallback": "en",
    "supportedLanguages": [
      "en",
      "zh-CN",
      "ja"
    ],
    "messages": {
      "en": {
        "languageName": "English",
        "title": "GitHub Issue and PR Scanner",
        "menu": "Scan my GitHub issues and PRs",
        "language": "Language",
        "automatic": "Automatic",
        "close": "Close",
        "filters": "Filters",
        "status": "Status",
        "type": "Type",
        "repository": "Repository",
        "sort": "Sort by",
        "stateOpen": "Open",
        "stateOpenFilter": "Open (includes draft PRs)",
        "stateClosed": "Closed",
        "stateMerged": "Merged",
        "stateDraft": "Draft",
        "stateAll": "All statuses",
        "typeAll": "All",
        "issue": "Issue",
        "issues": "Issues",
        "pullRequest": "Pull Request",
        "pr": "PR",
        "allRepos": "All repositories",
        "sortNameAsc": "Repository name A–Z",
        "sortNameDesc": "Repository name Z–A",
        "sortIssueDesc": "Issue count, highest first",
        "sortIssueAsc": "Issue count, lowest first",
        "sortPrDesc": "PR count, highest first",
        "sortPrAsc": "PR count, lowest first",
        "includeOrganizations": "Include repositories from organizations I belong to",
        "loadRepos": "Load repositories",
        "waiting": "Ready to load repositories",
        "repoList": "Repository list",
        "repoPagination": "Repository pagination",
        "detail": "Item details",
        "detailPagination": "Detail pagination",
        "previous": "Previous",
        "next": "Next",
        "back": "Back to repositories",
        "searchRepo": "Search this repository",
        "searchPlaceholder": "Keywords or GitHub search qualifiers",
        "search": "Search",
        "noRepos": "No repositories to query.",
        "repoPage": "Page {page} of {total}",
        "failures": "Failed reads ({count})",
        "repoLoaded": "Repositories loaded: {count}",
        "currentRepo": "Current repository: {repository}",
        "countProgress": "Counts checked: {completed} / {total}",
        "issueTotal": "Total issues: {count}{partial}",
        "prTotal": "Total PRs: {count}{partial}",
        "partial": " ({known}/{expected} repositories counted)",
        "unknownCount": "Count unknown",
        "page": "Page {page}",
        "loadingDetail": "Loading details…",
        "detailCount": "{count} on this page · {total} total",
        "detailError": "Could not load details · {error}",
        "retry": "Retry page {page}",
        "noResults": "No matching results.",
        "unknownAuthor": "Unknown author",
        "itemMeta": "{author} · Updated {date} · Comments {count}",
        "signIn": "Sign in to GitHub to load repositories.",
        "loadingPersonal": "Loading repositories for {login}…",
        "loadingOrg": "Loading repositories for organization {organization}…",
        "personalRepoError": "Personal repositories · {error}",
        "organizationRepoError": "{organization} repositories · {error}",
        "organizationListError": "Organization list · {error}",
        "repositoryCountError": "{repository} · {type} · {error}",
        "crossOrigin": "GitHub returned a pagination link to a different origin.",
        "sessionExpired": "Your GitHub session has expired. Sign in again.",
        "httpError": "GitHub request failed (HTTP {status}).",
        "accountMismatch": "The returned GitHub page does not match the signed-in account.",
        "invalidRoute": "Could not recognize the GitHub list ({key}).",
        "duplicateRepoPage": "The personal repository list returned the same page again.",
        "invalidPersonalRepos": "Could not recognize the personal repository list.",
        "invalidOrganizations": "Could not recognize the organizations list.",
        "invalidOrganizationRepos": "Could not read the organization repository list.",
        "invalidResults": "GitHub returned an unexpected results page.",
        "tooManyResults": "Results created in the same second exceed GitHub’s search limit.",
        "invalidItem": "Could not recognize the item returned by GitHub.",
        "typeCount": "{type} {count}"
      },
      "zh-CN": {
        "languageName": "简体中文",
        "title": "GitHub Issue 与 PR 扫描器",
        "menu": "扫描我的 GitHub Issues 与 PR",
        "language": "语言",
        "automatic": "自动识别",
        "close": "关闭",
        "filters": "筛选条件",
        "status": "状态",
        "type": "类型",
        "repository": "仓库",
        "sort": "排序",
        "stateOpen": "开启",
        "stateOpenFilter": "开启（含草稿 PR）",
        "stateClosed": "已关闭",
        "stateMerged": "已合并",
        "stateDraft": "草稿",
        "stateAll": "全部状态",
        "typeAll": "全部",
        "issue": "Issue",
        "issues": "Issues",
        "pullRequest": "Pull Request",
        "pr": "PR",
        "allRepos": "全部仓库",
        "sortNameAsc": "仓库名 A–Z",
        "sortNameDesc": "仓库名 Z–A",
        "sortIssueDesc": "Issue 数量从多到少",
        "sortIssueAsc": "Issue 数量从少到多",
        "sortPrDesc": "PR 数量从多到少",
        "sortPrAsc": "PR 数量从少到多",
        "includeOrganizations": "包含已加入组织的仓库",
        "loadRepos": "读取仓库",
        "waiting": "等待读取仓库",
        "repoList": "仓库列表",
        "repoPagination": "仓库分页",
        "detail": "条目明细",
        "detailPagination": "明细分页",
        "previous": "上一页",
        "next": "下一页",
        "back": "返回仓库列表",
        "searchRepo": "搜索本仓库",
        "searchPlaceholder": "关键词或 GitHub 搜索条件",
        "search": "搜索",
        "noRepos": "没有可查询的仓库。",
        "repoPage": "第 {page} / {total} 页",
        "failures": "{count} 项读取失败",
        "repoLoaded": "已读取 {count} 个仓库",
        "currentRepo": "当前仓库 {repository}",
        "countProgress": "数量统计 {completed} / {total}",
        "issueTotal": "Issues 合计 {count}{partial}",
        "prTotal": "PR 合计 {count}{partial}",
        "partial": "（已获得 {known}/{expected} 个仓库的数量）",
        "unknownCount": "数量未知",
        "page": "第 {page} 页",
        "loadingDetail": "正在读取明细…",
        "detailCount": "当前页 {count} 条 · 共 {total} 条",
        "detailError": "明细读取失败 · {error}",
        "retry": "重试读取第 {page} 页",
        "noResults": "没有符合条件的结果。",
        "unknownAuthor": "未知作者",
        "itemMeta": "{author} · 更新于 {date} · 评论 {count}",
        "signIn": "请先登录 GitHub，再读取仓库。",
        "loadingPersonal": "正在读取 {login} 的仓库…",
        "loadingOrg": "正在读取组织 {organization} 的仓库…",
        "personalRepoError": "个人仓库列表 · {error}",
        "organizationRepoError": "{organization} 仓库列表 · {error}",
        "organizationListError": "组织列表 · {error}",
        "repositoryCountError": "{repository} · {type} · {error}",
        "crossOrigin": "GitHub 返回了跨站分页链接。",
        "sessionExpired": "GitHub 会话已过期，请重新登录。",
        "httpError": "GitHub 请求失败（HTTP {status}）。",
        "accountMismatch": "GitHub 返回的页面与当前登录账号不匹配。",
        "invalidRoute": "无法识别 GitHub 列表（{key}）。",
        "duplicateRepoPage": "个人仓库列表重复返回同一页。",
        "invalidPersonalRepos": "无法识别个人仓库列表。",
        "invalidOrganizations": "无法识别已加入的组织列表。",
        "invalidOrganizationRepos": "无法读取组织仓库列表。",
        "invalidResults": "GitHub 返回了异常的结果页。",
        "tooManyResults": "同一秒内的结果超出了 GitHub 的查询上限。",
        "invalidItem": "无法识别 GitHub 返回的条目。",
        "typeCount": "{type} {count}"
      },
      "ja": {
        "languageName": "日本語",
        "title": "GitHub Issue・PR スキャナー",
        "menu": "自分の GitHub Issue と PR を検索",
        "language": "言語",
        "automatic": "自動検出",
        "close": "閉じる",
        "filters": "絞り込み条件",
        "status": "状態",
        "type": "種類",
        "repository": "リポジトリ",
        "sort": "並べ替え",
        "stateOpen": "オープン",
        "stateOpenFilter": "オープン（ドラフト PR を含む）",
        "stateClosed": "クローズ済み",
        "stateMerged": "マージ済み",
        "stateDraft": "ドラフト",
        "stateAll": "すべての状態",
        "typeAll": "すべて",
        "issue": "Issue",
        "issues": "Issue",
        "pullRequest": "プルリクエスト",
        "pr": "PR",
        "allRepos": "すべてのリポジトリ",
        "sortNameAsc": "リポジトリ名 A–Z",
        "sortNameDesc": "リポジトリ名 Z–A",
        "sortIssueDesc": "Issue 数が多い順",
        "sortIssueAsc": "Issue 数が少ない順",
        "sortPrDesc": "PR 数が多い順",
        "sortPrAsc": "PR 数が少ない順",
        "includeOrganizations": "所属する組織のリポジトリを含める",
        "loadRepos": "リポジトリを読み込む",
        "waiting": "リポジトリの読み込み待ち",
        "repoList": "リポジトリ一覧",
        "repoPagination": "リポジトリ一覧のページ切り替え",
        "detail": "項目の詳細",
        "detailPagination": "詳細のページ切り替え",
        "previous": "前へ",
        "next": "次へ",
        "back": "リポジトリ一覧に戻る",
        "searchRepo": "このリポジトリを検索",
        "searchPlaceholder": "キーワードまたは GitHub の検索条件",
        "search": "検索",
        "noRepos": "検索できるリポジトリがありません。",
        "repoPage": "{page} / {total} ページ",
        "failures": "読み込み失敗（{count}件）",
        "repoLoaded": "読み込み済みリポジトリ {count} 件",
        "currentRepo": "対象リポジトリ {repository}",
        "countProgress": "件数の確認 {completed} / {total}",
        "issueTotal": "Issue 合計 {count}{partial}",
        "prTotal": "PR 合計 {count}{partial}",
        "partial": "（{known}/{expected} リポジトリ確認済み）",
        "unknownCount": "件数不明",
        "page": "{page} ページ",
        "loadingDetail": "詳細を読み込み中…",
        "detailCount": "このページ {count} 件 · 全 {total} 件",
        "detailError": "詳細を読み込めませんでした · {error}",
        "retry": "{page} ページを再試行",
        "noResults": "条件に一致する結果がありません。",
        "unknownAuthor": "作成者不明",
        "itemMeta": "{author} · 更新 {date} · コメント {count} 件",
        "signIn": "リポジトリを読み込むには GitHub にログインしてください。",
        "loadingPersonal": "{login} のリポジトリを読み込み中…",
        "loadingOrg": "組織 {organization} のリポジトリを読み込み中…",
        "personalRepoError": "個人リポジトリ一覧 · {error}",
        "organizationRepoError": "{organization} のリポジトリ一覧 · {error}",
        "organizationListError": "組織一覧 · {error}",
        "repositoryCountError": "{repository} · {type} · {error}",
        "crossOrigin": "GitHub が別オリジンへのページリンクを返しました。",
        "sessionExpired": "GitHub のセッションが切れました。再度ログインしてください。",
        "httpError": "GitHub へのリクエストに失敗しました（HTTP {status}）。",
        "accountMismatch": "取得した GitHub ページがログイン中のアカウントと一致しません。",
        "invalidRoute": "GitHub の一覧を認識できませんでした（{key}）。",
        "duplicateRepoPage": "個人リポジトリ一覧で同じページが再度返されました。",
        "invalidPersonalRepos": "個人リポジトリ一覧を認識できませんでした。",
        "invalidOrganizations": "所属組織の一覧を認識できませんでした。",
        "invalidOrganizationRepos": "組織のリポジトリ一覧を読み込めませんでした。",
        "invalidResults": "GitHub が想定外の結果ページを返しました。",
        "tooManyResults": "同じ秒に作成された結果が GitHub の検索上限を超えています。",
        "invalidItem": "GitHub が返した項目を認識できませんでした。",
        "typeCount": "{type} {count}"
      }
    }
  };

  let languageChoice = GM_getValue(LANGUAGE_SETTING, 'auto');
  if (!I18N.supportedLanguages.includes(languageChoice)) languageChoice = 'auto';
  let language = resolveLanguage();

  function resolveLanguage() {
    if (languageChoice !== 'auto') return languageChoice;
    for (const preference of [...(navigator.languages || []), navigator.language]) {
      const base = preference?.toLowerCase().split('-')[0];
      const match = I18N.supportedLanguages.find(locale => locale.toLowerCase().split('-')[0] === base);
      if (match) return match;
    }
    return I18N.fallback;
  }

  function message(key, values = {}) {
    return { key, values };
  }

  function translate(value) {
    if (value instanceof Date) return value.toLocaleString(language);
    if (Array.isArray(value)) return value.map(translate).join(' · ');
    if (typeof value === 'number') return value.toLocaleString(language);
    if (typeof value === 'string') return value;
    const { key, values } = value;
    const template = I18N.messages[language][key] ?? I18N.messages[I18N.fallback][key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name) => translate(values[name] ?? ''));
  }

  class ScannerError extends Error {
    constructor(key, values) {
      const detail = message(key, values);
      super(translate(detail));
      this.detail = detail;
    }
  }

  function errorMessage(error) {
    return error instanceof ScannerError ? error.detail : String(error?.message ?? error);
  }

  const localizedElements = new WeakMap();

  function localize(element, value, attribute = 'textContent') {
    let messages = localizedElements.get(element);
    if (!messages) {
      messages = new Map();
      localizedElements.set(element, messages);
      element.setAttribute('data-i18n-live', '');
    }
    messages.set(attribute, value);
    if (attribute === 'textContent') element.textContent = translate(value);
    else element.setAttribute(attribute, translate(value));
  }

  function localizeMarkup(root) {
    for (const [marker, attribute] of [['text', 'textContent'], ['label', 'aria-label'], ['placeholder', 'placeholder']]) {
      const dataAttribute = 'data-i18n-' + marker;
      for (const element of root.querySelectorAll('[' + dataAttribute + ']')) {
        localize(element, message(element.getAttribute(dataAttribute)), attribute);
        element.removeAttribute(dataAttribute);
      }
    }
  }

  function applyLanguage(root, dialog) {
    dialog.element.lang = language;
    dialog.setTitle(translate(message('title')));
    const closeButton = dialog.element.querySelector('button.close');
    if (closeButton) localize(closeButton, message('close'), 'aria-label');
    const languageDock = dialog.element.querySelector('.language-dock');
    for (const element of [...languageDock.querySelectorAll('[data-i18n-live]'), ...root.querySelectorAll('[data-i18n-live]')]) {
      for (const [attribute, value] of localizedElements.get(element)) localize(element, value, attribute);
    }
  }

  function loginFrom(page) {
    return page.querySelector('meta[name="user-login"]')?.content.trim() || '';
  }

  async function fetchPage(path, login, signal) {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin) throw new ScannerError('crossOrigin');
    const response = await fetch(url, {
      credentials: 'same-origin',
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)])
    });
    if (new URL(response.url).pathname === '/login') throw new ScannerError('sessionExpired');
    if (!response.ok) throw new ScannerError('httpError', { status: response.status });
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    if (loginFrom(template.content).toLowerCase() !== login.toLowerCase()) {
      throw new ScannerError('accountMismatch');
    }
    return template.content;
  }

  function readRoute(page, key) {
    for (const script of page.querySelectorAll('script[data-target="react-app.embeddedData"]')) {
      const route = JSON.parse(script.textContent).payload?.[key];
      if (route) return route;
    }
    throw new ScannerError('invalidRoute', { key });
  }

  function repositoryName(path, owner) {
    const [account, name, ...rest] = path.split('/').filter(Boolean);
    if (account?.toLowerCase() !== owner.toLowerCase() || !/^[\w.-]+$/.test(name || '') || rest.length) return null;
    return account + '/' + name;
  }

  async function personalRepositories(login, addRepository, signal) {
    const visited = new Set();
    let path = '/' + encodeURIComponent(login) + '?tab=repositories';
    while (path) {
      if (visited.has(path)) throw new ScannerError('duplicateRepoPage');
      visited.add(path);
      const page = await fetchPage(path, login, signal);
      const list = page.querySelector('#user-repositories-list');
      if (!list) throw new ScannerError('invalidPersonalRepos');
      for (const link of list.querySelectorAll('a[itemprop~="codeRepository"]')) {
        const name = repositoryName(link.getAttribute('href') || '', login);
        if (name) addRepository(name);
      }
      path = [...list.querySelectorAll('.paginate-container a[href]')]
        .find(link => link.rel === 'next' || /^(next|下一页|次へ)$/i.test(link.textContent.trim()))?.getAttribute('href');
    }
  }

  async function joinedOrganizations(login, signal) {
    const page = await fetchPage('/settings/organizations', login, signal);
    const settings = page.querySelector('main') || page;
    const names = new Map();
    for (const link of settings.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href');
      const match = href.match(/^\/(?:organizations\/([\w-]+)\/settings(?:\/|$)|orgs\/([\w-]+)\/(?:people|repositories|teams)(?:[/?#]|$))/i);
      const account = href.match(/^\/([\w-]+)\/?$/)?.[1];
      const organizationLink = link.matches('[data-hovercard-type="organization"], [data-hovercard-url^="/orgs/"]')
        || link.querySelector('img[alt]')?.alt.toLowerCase() === '@' + account?.toLowerCase();
      const profile = organizationLink ? account : null;
      const name = match?.[1] || match?.[2] || profile;
      if (name) names.set(name.toLowerCase(), name);
    }
    if (!names.size && !/organizations|组织|組織/i.test(settings.querySelector('h1, h2')?.textContent || '')) {
      throw new ScannerError('invalidOrganizations');
    }
    return [...names.values()];
  }

  async function organizationRepositories(organization, login, addRepository, signal) {
    for (let pageNumber = 1; ; pageNumber += 1) {
      const page = await fetchPage('/orgs/' + encodeURIComponent(organization) + '/repositories?type=all&page=' + pageNumber, login, signal);
      const route = readRoute(page, 'orgReposPageRoute');
      if (route.errorMessage || !Number.isInteger(route.pageCount) || !Array.isArray(route.repositories)) {
        throw new ScannerError('invalidOrganizationRepos');
      }
      for (const repo of route.repositories) {
        const name = repositoryName('/' + repo.owner + '/' + repo.name, organization);
        if (name) addRepository(name);
      }
      if (pageNumber >= route.pageCount) return;
    }
  }

  async function readSearchPage(data, repository, type, query, pageNumber, signal, retainRows) {
    const params = new URLSearchParams({ q: query, page: String(pageNumber) });
    const issue = type === 'issue';
    const key = '/' + repository + (issue ? '/issues?' : '/pulls?') + params;
    const cached = data.cache.get(key);
    if (cached) {
      data.cache.delete(key);
      data.cache.set(key, cached);
      return cached;
    }
    const page = await fetchPage(key, data.login, signal);
    signal.throwIfAborted();
    const route = readRoute(page, issue ? 'issuesIndexContentRoute' : 'repoPullsDashboardContentRoute');
    const paging = issue ? route.pageInfo : route;
    const rows = route.results || [];
    const totalCount = paging?.totalCount ?? 0;
    if (paging?.currentPage !== pageNumber || !Array.isArray(rows) || (pageNumber === 1 && !rows.length && totalCount > 0)) {
      throw new ScannerError('invalidResults');
    }
    const result = { totalCount, totalPages: paging.totalPages ?? 1, rows };
    if (retainRows) {
      data.cache.set(key, result);
      if (data.cache.size > DETAIL_CACHE_SIZE) data.cache.delete(data.cache.keys().next().value);
    }
    return result;
  }

  function searchQuery(type, status, keyword = '') {
    const stateQuery = type === 'pr' && status === 'closed' ? 'is:closed is:unmerged' : STATE_QUERIES[status];
    return ['is:' + type, stateQuery, 'sort:created-desc', keyword].filter(Boolean).join(' ');
  }

  function availableTypes(status) {
    return status === 'draft' || status === 'merged' ? ['pr'] : ['issue', 'pr'];
  }

  function dateQualifier(seconds) {
    return new Date(seconds * 1000).toISOString().replace('.000Z', 'Z');
  }

  async function readDetailPage(data, detail, cursor, signal) {
    const { repository, type, status, keyword } = detail;
    const query = searchQuery(type, status, keyword);
    let total = cursor.total;
    const pending = [...cursor.pending];
    while (pending.length) {
      const range = pending.pop();
      const { page, from, to } = range;
      const qualifier = from === undefined ? '' : ' created:' + dateQualifier(from) + '..' + dateQualifier(to);
      const result = await readSearchPage(data, repository, type, query + qualifier, page, signal, true);
      total ??= result.totalCount;
      if (result.totalCount > SEARCH_LIMIT && page === 1) {
        // Only investigate older time ranges when the reader reaches them.
        const start = from ?? 0;
        const end = to ?? Math.ceil(Date.now() / 1000);
        const middle = Math.floor((start + end) / 2);
        if (start >= end) throw new ScannerError('tooManyResults');
        pending.push({ from: start, to: middle, page: 1 }, { from: middle + 1, to: end, page: 1 });
        continue;
      }
      if (!result.rows.length && pending.length) continue;
      if (page < result.totalPages) pending.push({ ...range, page: page + 1 });
      return { rows: result.rows, total, pending };
    }
    return { rows: [], total: total ?? 0, pending };
  }

  function itemRecord(row, repository, type) {
    const issue = type === 'issue';
    const item = issue ? row.issue : row;
    if (!item?.number || !item.title || !item.state) throw new ScannerError('invalidItem');
    const displayState = item.displayState || item.state;
    const state = displayState.endsWith('_MERGED') ? 'merged'
      : displayState.endsWith('_DRAFT') ? 'draft'
        : item.state.endsWith('_CLOSED') ? 'closed' : 'open';
    return {
      number: item.number,
      title: item.title,
      state,
      author: item.author?.login || item.author?.displayLogin || '',
      labels: (item.labels || []).map(label => label.name).filter(Boolean),
      comments: item.commentCount ?? 0,
      updatedAt: item.updatedAt || item.createdAt,
      htmlUrl: location.origin + '/' + repository + (issue ? '/issues/' : '/pull/') + item.number
    };
  }

  function addElement(parent, tag, properties = {}) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(properties)) {
      if (key === 'textContent') localize(element, value);
      else if (key === 'className') element.className = value;
      else element.setAttribute(key, value);
    }
    parent.append(element);
    return element;
  }

  function createUi(dialog) {
    const root = document.createElement('div');
    root.className = 'github-scanner';
    root.innerHTML = [
      '<div class="filters" role="group" data-i18n-label="filters">',
      '  <label><span data-i18n-text="status"></span><select class="state"><option value="open" selected data-i18n-text="stateOpenFilter"></option><option value="closed" data-i18n-text="stateClosed"></option><option value="merged" data-i18n-text="stateMerged"></option><option value="draft" data-i18n-text="stateDraft"></option><option value="all" data-i18n-text="stateAll"></option></select></label>',
      '  <label><span data-i18n-text="type"></span><select class="type"><option value="all" data-i18n-text="typeAll"></option><option value="issue" data-i18n-text="issue"></option><option value="pr" data-i18n-text="pullRequest"></option></select></label>',
      '  <label><span data-i18n-text="repository"></span><select class="repository" disabled><option value="all" selected data-i18n-text="allRepos"></option></select></label>',
      '  <label><span data-i18n-text="sort"></span><select class="sort">',
      '    <option value="name:asc" selected data-i18n-text="sortNameAsc"></option>',
      '    <option value="name:desc" data-i18n-text="sortNameDesc"></option>',
      '    <option value="issue:desc" data-i18n-text="sortIssueDesc"></option>',
      '    <option value="issue:asc" data-i18n-text="sortIssueAsc"></option>',
      '    <option value="pr:desc" data-i18n-text="sortPrDesc"></option>',
      '    <option value="pr:asc" data-i18n-text="sortPrAsc"></option>',
      '  </select></label>',
      '  <label class="checkbox"><input class="include-organizations" type="checkbox"><span data-i18n-text="includeOrganizations"></span></label>',
      '  <button class="scan-button primary" type="button" data-i18n-text="loadRepos"></button>',
      '</div>',
      '<div class="scanner-body">',
      '  <div class="status" role="status" data-i18n-text="waiting"></div>',
      '  <details class="failures" hidden><summary></summary><ul></ul></details>',
      '  <section class="overview" data-i18n-label="repoList" hidden>',
      '    <div class="overview-results"></div>',
      '    <nav class="pagination" data-i18n-label="repoPagination" hidden><button class="repo-previous" type="button" data-i18n-text="previous"></button><span class="repo-page"></span><button class="repo-next" type="button" data-i18n-text="next"></button></nav>',
      '  </section>',
      '  <section class="detail" data-i18n-label="detail" hidden>',
      '    <div class="detail-header"><button class="back" type="button" data-i18n-text="back"></button><strong class="detail-title"></strong></div>',
      '    <form class="detail-search"><label><span data-i18n-text="searchRepo"></span><input class="keyword" type="search" data-i18n-placeholder="searchPlaceholder"></label><button type="submit" data-i18n-text="search"></button></form>',
      '    <div class="detail-status" role="status"></div>',
      '    <div class="results"></div>',
      '    <nav class="pagination" data-i18n-label="detailPagination"><button class="previous" type="button" data-i18n-text="previous"></button><span class="page-label"></span><button class="next" type="button" data-i18n-text="next"></button></nav>',
      '  </section>',
      '</div>'
    ].join('\n');
    dialog.content.append(root);
    localizeMarkup(root);
    const languageDock = document.createElement('label');
    languageDock.className = 'language-dock';
    languageDock.innerHTML = '<span data-i18n-text="language"></span><select class="language"><option value="auto" data-i18n-text="automatic"></option></select>';
    dialog.element.querySelector('button.close').before(languageDock);
    languageDock.addEventListener('pointerdown', event => event.stopPropagation());
    localizeMarkup(languageDock);
    const languageSelect = languageDock.querySelector('.language');
    for (const locale of I18N.supportedLanguages) {
      addElement(languageSelect, 'option', { value: locale, lang: locale, textContent: I18N.messages[locale].languageName });
    }
    languageSelect.value = languageChoice;
    languageSelect.addEventListener('change', () => {
      languageChoice = languageSelect.value;
      GM_setValue(LANGUAGE_SETTING, languageChoice);
      refreshLanguage();
    });
    window.addEventListener('languagechange', refreshLanguage);
    applyLanguage(root, dialog);

    function refreshLanguage() {
      const nextLanguage = resolveLanguage();
      if (nextLanguage === language) return;
      language = nextLanguage;
      applyLanguage(root, dialog);
      registerMenu();
    }

    const data = {
      login: '', repositories: [], errors: [], counts: new Map(), cache: new Map(),
      repositoryPage: 1, discovery: null, counting: null, countProgress: null, detailRequest: null, detail: null
    };
    const find = selector => root.querySelector('.' + selector);
    const ui = {
      data, body: find('scanner-body'),
      includeOrganizations: find('include-organizations'), scanButton: find('scan-button'),
      status: find('status'), state: find('state'), type: find('type'), repository: find('repository'), sort: find('sort'),
      failures: find('failures'), overview: find('overview'), overviewResults: find('overview-results'),
      repoPrevious: find('repo-previous'), repoNext: find('repo-next'), repoPage: find('repo-page'),
      detail: find('detail'), back: find('back'), detailTitle: find('detail-title'), detailSearch: find('detail-search'),
      keyword: find('keyword'), detailStatus: find('detail-status'), results: find('results'),
      previous: find('previous'), next: find('next'), pageLabel: find('page-label')
    };

    ui.scanButton.addEventListener('click', () => loadRepositories(ui));
    ui.state.addEventListener('change', () => {
      const supportsIssues = availableTypes(ui.state.value).includes('issue');
      ui.type.querySelector('[value="issue"]').disabled = !supportsIssues;
      for (const option of ui.sort.querySelectorAll('option[value^="issue:"]')) option.disabled = !supportsIssues;
      if (ui.type.selectedOptions[0].disabled) ui.type.value = 'all';
      if (ui.sort.selectedOptions[0].disabled) ui.sort.value = 'name:asc';
      changeScope(ui);
    });
    ui.type.addEventListener('change', () => changeScope(ui));
    ui.repository.addEventListener('change', () => changeScope(ui));
    ui.sort.addEventListener('change', () => {
      data.repositoryPage = 1;
      if (!data.login || data.discovery) return;
      if (!ui.overview.hidden) renderOverview(ui);
    });
    ui.repoPrevious.addEventListener('click', () => {
      data.repositoryPage -= 1;
      renderOverview(ui);
    });
    ui.repoNext.addEventListener('click', () => {
      data.repositoryPage += 1;
      renderOverview(ui);
    });
    ui.back.addEventListener('click', () => {
      closeDetail(ui);
      renderOverview(ui);
    });
    ui.detailSearch.addEventListener('submit', event => {
      event.preventDefault();
      const { repository, type } = data.detail;
      openDetail(ui, repository, type, ui.keyword.value.trim());
    });
    ui.previous.addEventListener('click', () => loadDetail(ui, data.detail.index - 1));
    ui.next.addEventListener('click', () => loadDetail(ui, data.detail.index + 1));
  }

  function visibleTypes(ui) {
    return ui.type.value === 'all' ? availableTypes(ui.state.value) : [ui.type.value];
  }

  function countKey(status, repository, type) {
    return [status, repository, type].join('/');
  }

  function sortRepositories(ui) {
    const { data } = ui;
    if (ui.repository.value !== 'all') return [ui.repository.value];
    const [field, order] = ui.sort.value.split(':');
    const direction = order === 'desc' ? -1 : 1;
    if (field === 'name') return direction === 1 ? data.repositories : [...data.repositories].reverse();

    const status = ui.state.value;
    const counts = data.repositories.map(repository => ({
      repository, total: data.counts.get(countKey(status, repository, field))?.total
    }));
    counts.sort((a, b) => {
      const aUnknown = !Number.isFinite(a.total);
      const bUnknown = !Number.isFinite(b.total);
      if (aUnknown !== bUnknown) return aUnknown ? 1 : -1;
      if (!aUnknown && a.total !== b.total) return direction * (a.total - b.total);
      return a.repository.localeCompare(b.repository);
    });
    return counts.map(({ repository }) => repository);
  }

  function renderOverview(ui, resetScroll = true) {
    const { data } = ui;
    const repositories = sortRepositories(ui);
    const pageCount = Math.max(1, Math.ceil(repositories.length / REPOSITORIES_PER_PAGE));
    const offset = (data.repositoryPage - 1) * REPOSITORIES_PER_PAGE;
    if (resetScroll) ui.body.scrollTop = 0;
    ui.overviewResults.replaceChildren();
    if (!repositories.length) addElement(ui.overviewResults, 'p', { className: 'empty', textContent: message('noRepos') });
    for (const repository of repositories.slice(offset, offset + REPOSITORIES_PER_PAGE)) {
      const row = addElement(ui.overviewResults, 'div', { className: 'repository-row' });
      addElement(row, 'a', {
        href: location.origin + '/' + repository, target: '_blank', rel: 'noopener noreferrer', textContent: repository
      });
      const actions = addElement(row, 'div', { className: 'repository-actions' });
      for (const type of visibleTypes(ui)) {
        const key = countKey(ui.state.value, repository, type);
        const button = addElement(actions, 'button', { type: 'button', 'data-count-key': key });
        updateCountButton(button, type, data.counts.get(key));
        button.addEventListener('click', () => openDetail(ui, repository, type));
      }
    }
    ui.repoPage.parentNode.hidden = pageCount <= 1;
    localize(ui.repoPage, message('repoPage', { page: data.repositoryPage, total: pageCount }));
    ui.repoPrevious.disabled = data.repositoryPage <= 1;
    ui.repoNext.disabled = data.repositoryPage >= pageCount;
  }

  function renderFailures(ui, errors) {
    ui.failures.hidden = errors.length === 0;
    localize(ui.failures.querySelector('summary'), message('failures', { count: errors.length }));
    const list = ui.failures.querySelector('ul');
    list.replaceChildren();
    for (const error of errors) addElement(list, 'li', { textContent: error });
  }

  function changeScope(ui) {
    if (!ui.data.login || ui.data.discovery) return;
    closeDetail(ui);
    ui.data.repositoryPage = 1;
    renderOverview(ui);
    readCounts(ui);
  }

  function updateCountStatus(ui) {
    const { countProgress } = ui.data;
    const { completed, jobs, totals } = countProgress;
    const parts = [message('repoLoaded', { count: ui.data.repositories.length })];
    if (ui.repository.value !== 'all') parts.push(message('currentRepo', { repository: ui.repository.value }));
    parts.push(message('countProgress', { completed, total: jobs.size }));
    for (const type of ['issue', 'pr']) {
      const { total, known, expected } = totals[type];
      const count = known === 0 && expected > 0 ? '—' : total;
      const partial = known < expected ? message('partial', { known, expected }) : '';
      parts.push(message(type === 'issue' ? 'issueTotal' : 'prTotal', { count, partial }));
    }
    localize(ui.status, parts);
  }

  function recordCount(ui, key, count) {
    const { counts, countProgress } = ui.data;
    const previous = counts.get(key);
    counts.set(key, count);
    const type = countProgress?.jobs.get(key);
    if (!type) return;

    const totals = countProgress.totals[type];
    if (!previous) countProgress.completed += 1;
    totals.total += (count.total ?? 0) - (previous?.total ?? 0);
    totals.known += Number(count.total !== undefined) - Number(previous?.total !== undefined);
    updateCountStatus(ui);
  }

  async function readCounts(ui) {
    const { data } = ui;
    data.counting?.abort();
    const controller = new AbortController();
    data.counting = controller;
    const { signal } = controller;
    const status = ui.state.value;
    const repositories = ui.repository.value === 'all' ? data.repositories : [ui.repository.value];
    const types = availableTypes(status);
    const jobs = repositories.flatMap(repository => types.map(type => ({
      repository, type, key: countKey(status, repository, type)
    })));
    const progress = {
      jobs: new Map(jobs.map(({ key, type }) => [key, type])), completed: 0,
      totals: {
        issue: { total: 0, known: 0, expected: types.includes('issue') ? repositories.length : 0 },
        pr: { total: 0, known: 0, expected: repositories.length }
      }
    };
    data.countProgress = progress;
    const pending = [];
    for (const job of jobs) {
      const count = data.counts.get(job.key);
      if (!count) {
        pending.push(job);
        continue;
      }
      progress.completed += 1;
      if (count.total !== undefined) {
        progress.totals[job.type].total += count.total;
        progress.totals[job.type].known += 1;
      }
    }
    let next = 0;

    updateCountStatus(ui);
    renderFailures(ui, data.errors);
    async function worker() {
      while (!signal.aborted && next < pending.length) {
        const { repository, type, key } = pending[next++];
        try {
          const result = await readSearchPage(data, repository, type, searchQuery(type, status), 1, signal, false);
          signal.throwIfAborted();
          recordCount(ui, key, { total: result.totalCount });
        } catch (error) {
          if (signal.aborted) return;
          if (data.counts.get(key)?.total !== undefined) continue;
          recordCount(ui, key, { error: errorMessage(error) });
        }
        // Update only the count for this repository so keyboard focus stays in place.
        const button = ui.overviewResults.querySelector('button[data-count-key="' + key + '"]');
        if (button) updateCountButton(button, type, data.counts.get(key));
      }
    }
    await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENT_COUNTS, pending.length) }, worker));
    if (signal.aborted) return;
    const errors = [...data.errors];
    for (const { key, repository, type } of jobs) {
      const error = data.counts.get(key)?.error;
      if (error) errors.push(message('repositoryCountError', { repository, type: message(TYPE_LABELS[type]), error }));
    }
    renderFailures(ui, errors);
    if (!ui.overview.hidden && !ui.sort.value.startsWith('name:') && pending.length) renderOverview(ui, false);
  }

  function updateCountButton(button, type, count) {
    const value = count?.error ? message('unknownCount') : (count?.total ?? '…');
    localize(button, message('typeCount', { type: message(TYPE_LABELS[type]), count: value }));
    button.disabled = count?.total === 0;
    localize(button, count?.error || '', 'title');
  }

  function closeDetail(ui) {
    ui.data.detailRequest?.abort();
    ui.data.detail = null;
    ui.detail.hidden = true;
    ui.overview.hidden = false;
  }

  function openDetail(ui, repository, type, keyword = '') {
    const { data } = ui;
    data.detail = {
      repository, type, keyword, status: ui.state.value, index: -1,
      cursors: [{ pending: [{ page: 1 }] }]
    };
    ui.overview.hidden = true;
    ui.detail.hidden = false;
    ui.body.scrollTop = 0;
    localize(ui.detailTitle, [repository, message(TYPE_LABELS[type])]);
    ui.keyword.value = keyword;
    ui.results.replaceChildren();
    loadDetail(ui, 0);
  }

  async function loadDetail(ui, index) {
    const { data } = ui;
    const detail = data.detail;
    const cursor = detail.cursors[index];
    if (!cursor) return;
    data.detailRequest?.abort();
    const controller = new AbortController();
    data.detailRequest = controller;
    const { signal } = controller;
    ui.previous.disabled = true;
    ui.next.disabled = true;
    localize(ui.pageLabel, message('page', { page: index + 1 }));
    localize(ui.detailStatus, message('loadingDetail'));
    try {
      const result = await readDetailPage(data, detail, cursor, signal);
      signal.throwIfAborted();
      const items = result.rows.map(row => itemRecord(row, detail.repository, detail.type));
      const { repository, type, status, keyword } = detail;
      if (!keyword && index === 0) recordCount(ui, countKey(status, repository, type), { total: result.total });
      if (result.pending.length) detail.cursors[index + 1] = { total: result.total, pending: result.pending };
      else detail.cursors.length = index + 1;
      detail.index = index;
      localize(ui.detailStatus, message('detailCount', { count: items.length, total: result.total }));
      renderItems(ui.results, items);
      ui.body.scrollTop = 0;
    } catch (error) {
      if (signal.aborted) return;
      localize(ui.detailStatus, message('detailError', { error: errorMessage(error) }));
      localize(ui.pageLabel, detail.index < 0 ? '' : message('page', { page: detail.index + 1 }));
      const retry = addElement(ui.results, 'button', { type: 'button', textContent: message('retry', { page: index + 1 }) });
      retry.addEventListener('click', () => {
        retry.remove();
        loadDetail(ui, index);
      }, { once: true });
    } finally {
      if (!signal.aborted) {
        ui.previous.disabled = detail.index <= 0;
        ui.next.disabled = detail.index < 0 || !detail.cursors[detail.index + 1];
      }
    }
  }

  function renderItems(results, items) {
    results.replaceChildren();
    if (!items.length) addElement(results, 'p', { className: 'empty', textContent: message('noResults') });
    for (const item of items) {
      const card = addElement(results, 'article', { className: 'result-item' });
      const title = addElement(card, 'div', { className: 'result-title' });
      addElement(title, 'a', { href: item.htmlUrl, target: '_blank', rel: 'noopener noreferrer', textContent: '#' + item.number + ' ' + item.title });
      addElement(title, 'span', { className: 'badge ' + item.state, textContent: message(ITEM_STATE_LABELS[item.state]) });
      addElement(card, 'div', {
        className: 'result-meta',
        textContent: message('itemMeta', {
          author: item.author || message('unknownAuthor'),
          date: item.updatedAt ? new Date(item.updatedAt) : '',
          count: item.comments
        })
      });
      if (item.labels.length) addElement(card, 'div', { className: 'labels', textContent: item.labels.join(' · ') });
    }
  }

  async function loadRepositories(ui) {
    const login = loginFrom(document);
    if (!ACCOUNT_PATTERN.test(login)) {
      localize(ui.status, message('signIn'));
      return;
    }
    const { data } = ui;
    data.counting?.abort();
    const controller = new AbortController();
    data.discovery = controller;
    const { signal } = controller;
    closeDetail(ui);
    data.login = '';
    data.countProgress = null;
    data.counts.clear();
    data.cache.clear();
    ui.overview.hidden = true;
    ui.failures.hidden = true;
    ui.scanButton.disabled = true;
    ui.includeOrganizations.disabled = true;
    ui.repository.disabled = true;
    localize(ui.status, message('loadingPersonal', { login }));
    const repositories = new Map();
    const errors = [];
    const addRepository = name => repositories.set(name.toLowerCase(), name);
    try {
      await personalRepositories(login, addRepository, signal).catch(error => {
        errors.push(message('personalRepoError', { error: errorMessage(error) }));
      });
      if (ui.includeOrganizations.checked) {
        try {
          for (const organization of await joinedOrganizations(login, signal)) {
            localize(ui.status, message('loadingOrg', { organization }));
            await organizationRepositories(organization, login, addRepository, signal).catch(error => {
              errors.push(message('organizationRepoError', { organization, error: errorMessage(error) }));
            });
          }
        } catch (error) {
          errors.push(message('organizationListError', { error: errorMessage(error) }));
        }
      }
      data.login = login;
      data.errors = errors;
      data.repositories = [...repositories.values()].sort((a, b) => a.localeCompare(b));
      data.repositoryPage = 1;
      ui.repository.replaceChildren();
      addElement(ui.repository, 'option', { value: 'all', textContent: message('allRepos') });
      for (const repository of data.repositories) addElement(ui.repository, 'option', { value: repository, textContent: repository });
      ui.overview.hidden = false;
      renderOverview(ui);
      readCounts(ui);
    } finally {
      data.discovery = null;
      ui.scanButton.disabled = false;
      ui.includeOrganizations.disabled = false;
      ui.repository.disabled = false;
    }
  }

  let scanner;
  let menuId;

  async function createScanner() {
    const dialog = await SchwiDialog.createDialog('min(1100px, 96vw)', 'min(820px, 92vh)', {
      title: translate(message('title')),
      closeOnBackdropClick: true,
      closeOnEscape: true,
      showCloseButton: true,
      draggable: true
    });
    createUi(dialog);
    SchwiDialog.installStyles(dialog.content, `
      .github-scanner [hidden] { display: none; }
      .github-scanner { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 12px; height: 100%; color: #24292f; font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .filters, .pagination, .detail-header, .detail-search { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; }
      .filters { padding-bottom: 12px; border-bottom: 1px solid #d8dee4; }
      .filters label { min-width: 0; max-width: 100%; }
      .filters select, .filters .scan-button { min-height: 36px; }
      .filters select { max-width: 100%; }
      .filters .checkbox { display: flex; align-items: center; gap: 6px; min-height: 36px; color: #24292f; }
      .filters .checkbox input { flex: none; margin: 0; }
      .language-dock { display: flex; align-items: center; gap: 6px; margin-inline: 8px; color: #57606a; font-size: 12px; font-weight: 400; white-space: nowrap; }
      .language-dock select { min-width: 0; padding: 4px 6px; }
      .scanner-body { display: grid; align-content: start; gap: 12px; min-width: 0; overflow: auto; }
      label { display: grid; gap: 5px; color: #57606a; }
      input, select, button { font: inherit; }
      input[type="search"], select { min-width: 150px; padding: 7px 9px; border: 1px solid #d0d7de; border-radius: 6px; background: #fff; color: #24292f; }
      button { padding: 7px 12px; border: 1px solid #d0d7de; border-radius: 6px; background: #fff; color: #24292f; cursor: pointer; }
      button:hover:not(:disabled) { background: #f6f8fa; }
      button:disabled { cursor: default; opacity: .55; }
      .primary { border-color: #1f883d; background: #1f883d; color: #fff; }
      .primary:hover:not(:disabled) { background: #1a7f37; }
      .status { min-height: 20px; color: #57606a; overflow-wrap: anywhere; }
      .overview, .detail { display: grid; gap: 12px; }
      .overview-results { display: grid; gap: 6px; }
      .repository-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; border: 1px solid #d8dee4; border-radius: 6px; padding: 8px 12px; }
      .repository-row a { overflow-wrap: anywhere; font-weight: 600; }
      .repository-actions { display: flex; gap: 6px; }
      .detail-header { align-items: center; }
      .detail-title { overflow-wrap: anywhere; }
      .detail-status { color: #57606a; }
      .results { display: grid; gap: 8px; min-height: 0; }
      .result-item { padding: 11px 12px; border: 1px solid #d0d7de; border-radius: 6px; background: #fff; }
      .result-title { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; font-size: 15px; font-weight: 600; }
      a { color: #0969da; text-decoration: none; }
      a:hover { text-decoration: underline; }
      .badge { padding: 2px 6px; border-radius: 999px; font-size: 11px; font-weight: 600; }
      .badge.open { background: #dafbe1; color: #1a7f37; }
      .badge.merged { background: #fbefff; color: #8250df; }
      .badge.draft { background: #eaeef2; color: #57606a; }
      .badge.closed { background: #ffebe9; color: #cf222e; }
      .result-meta { margin-top: 5px; color: #57606a; font-size: 12px; }
      .labels { margin-top: 5px; color: #8250df; font-size: 12px; }
      .empty { padding: 24px 12px; text-align: center; color: #57606a; }
      .failures { color: #a40e26; overflow-wrap: anywhere; }
      .failures summary { cursor: pointer; }
      .pagination { justify-content: center; align-items: center; margin-top: auto; padding-top: 4px; }
      .page-label { min-width: 100px; text-align: center; color: #57606a; }
      @media (max-width: 640px) {
        .filters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .filters select { width: 100%; min-width: 0; }
      }
    `, dialog.styleSupport);
    return dialog;
  }

  async function openScanner() {
    scanner ??= createScanner();
    const dialog = await scanner;
    dialog.show();
  }

  function registerMenu() {
    if (menuId != null) GM_unregisterMenuCommand(menuId);
    menuId = GM_registerMenuCommand(translate(message('menu')), openScanner);
  }

  registerMenu();
})();
