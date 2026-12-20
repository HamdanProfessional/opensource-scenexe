  let customServer = false, customServerUrl = '', waitingForServer = false, tankData
  let appConfig = window.SCENEXE_CONFIG || {}
  let appMode = !!appConfig.app
  let appVersion = appConfig.version || ''
  let apiBase = appMode && appConfig.server ? String(appConfig.server).replace(/\/+$/, '') : ''
  let serverPath = function(p) { return apiBase ? apiBase + p : p }
  let wsAddress = function(s) {
    s = String(s || '').trim()
    if(!s) { return '' }
    if(!/^(https?|wss?):\/\//i.test(s)) { s = (appConfig.secure ? 'https://' : 'http://') + s }
    return s.replace(/\/+$/, '').replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:')
  }
  let storedServer = ''
  try { storedServer = localStorage.scenexeServer || '' } catch(e) {}
  let appServer = appMode ? wsAddress(storedServer || appConfig.server || '') : ''
  let pageUrl = new URL(location.href)
  let urlParams = pageUrl.searchParams
  if(urlParams.get('g')) {
    urlParams.delete('g')
  }
  history.pushState('', '', pageUrl.href)
  let isLocal = false, localSocket = function() {}, data = {}
  let gameCurrentServer = {
    address: appServer || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${new URL(location.href).host}`,
    ws: false,
    u: false,
  }
  try {
    if(urlParams.get('l')) {
      isLocal = true
      customServer = true
    } else if(urlParams.get('s')) {
      let u = new URL(`${location.protocol === 'https:' ? 'wss' : 'ws'}://` + urlParams.get('s'))
      customServerUrl = u.host
      gameCurrentServer.address = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${customServerUrl}`
      customServer = true
    }
  } catch(e) {}
  !function() {
    let elementIds = ['mapInfo', 'coords', 'modals', 'disconnectText', 'disconnectReload', 'disconnectDark', 'disconnect', 'serverSelectLowerText', 'serverSelectLeftOuter', 'serverSelectRightOuter', 'serverSelectRight', 'serverSelectLeft', 'serverSelectSlide', 'respawnCanvas', 'title', 'contactContent', 'contactDark', 'contactSubmit', 'contactCancel', 'tipsBack', 'tipsDark', 'changelogContent', 'changelogBack', 'changelogDark', 'changelogFull', 'changelog', 'serverSelectLower', 'debugSlide', 'debugText', 'joystickRightInner', 'joystickRight', 'joystickLeftInner', 'joystickLeft', 'killer', 'respawnText', 'respawnContinue', 'panel', 'respawnPanel', 'tankName', 'tankLevel', 'tankScoreDisplay', 'tankLevelDisplay', 'tankScoreBar', 'tankLevelBar', 'chat', 'gameCanvas', 'hudCanvas', 'mapCanvas', 'overlay1', 'overlay2', 'playMenu', 'connectingSmall', 'connecting', 'playButton', 'statDisplayLeft', 'statDisplayRight', 'leaderboard', 'leaderboardEntries']
    for(let i=elementIds.length-1;i>=0;i--) {
      window[elementIds[i]] = document.getElementById(elementIds[i])
    }
    window.openExternalLink = function(url) {
      if(window.AndroidApp && window.AndroidApp.openUrl) {
        try { window.AndroidApp.openUrl(String(url)); return } catch(e) {}
      }
      window.open(String(url), '_blank', 'noopener')
    }
    document.body.classList.toggle('is-mobile', !!mobile)
    document.body.classList.toggle('is-app', appMode)
    if(appMode && title) { title.textContent = 'Scenexe' }
    window.scenexeDebug = {
      get page() { return page },
      get game() { return game },
      get gameData() { return gameData },
      get server() { return gameCurrentServer }
    }
    window.scenexeApp = {
      app: appMode,
      version: appVersion,
      apiBase: apiBase,
      server: gameCurrentServer.address,
      serverPath: serverPath
    }
    let username = document.getElementById('name'), admin = false
    const darknessCanvas = document.createElement('canvas')
    const pack = function(value) {
      return msgpack.encode(value)
    }
    const unpack = function(bytes) {
      return msgpack.decode(bytes)
    }
    const defaultTankData = JSON_tankData;
    defaultTankData.weaponUpgradeMap['@@override'] = {
      level: 0,
      upgrades: []
    }
    defaultTankData.bodyUpgradeMap['@@override'] = {
      level: 0,
      upgrades: []
    }
