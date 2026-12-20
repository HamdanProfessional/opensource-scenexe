    // Touch-only controls that sit on top of the game: quick chat and a menu.
    const mobileUI = (function() {
      const touchDevice = !!appMode
      if(!touchDevice) { return null }

      const stop = function(e) { e.stopPropagation() }
      const shield = function(el) {
        for(const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'pointerup']) {
          el.addEventListener(ev, stop, { passive: true })
        }
      }

      const bar = document.createElement('div')
      bar.id = 'mobileBar'
      bar.innerHTML =
        '<button id="mobileChatBtn" class="mobileIconBtn" type="button" aria-label="Quick chat">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 5v2h10V9H7Zm0 4v2h7v-2H7Z"/></svg></button>' +
        '<button id="mobileMenuBtn" class="mobileIconBtn" type="button" aria-label="Menu">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v2.5H3V5Zm0 5.75h18v2.5H3v-2.5Zm0 5.75h18V19H3v-2.5Z"/></svg></button>'
      document.body.appendChild(bar)

      const menu = document.createElement('div')
      menu.id = 'mobileMenu'
      menu.innerHTML =
        '<div id="mobileMenuCard" role="dialog" aria-label="Game menu">' +
        '<div id="mobileMenuTitle">Menu</div>' +
        '<button type="button" data-act="resume">Resume</button>' +
        '<button type="button" data-act="chat">Quick Chat</button>' +
        '<button type="button" data-act="settings">Settings</button>' +
        '<button type="button" data-act="tips">How to Play</button>' +
        '<button type="button" data-act="safety">Report or Block</button>' +
        '<button type="button" data-act="privacy">Privacy Policy</button>' +
        '<button type="button" data-act="leave" class="danger">Leave Game</button>' +
        '</div>'
      document.body.appendChild(menu)

      shield(bar)
      shield(menu)

      const chatBtn = bar.querySelector('#mobileChatBtn')
      const menuBtn = bar.querySelector('#mobileMenuBtn')
      const card = menu.querySelector('#mobileMenuCard')
      let open = false

      const setMenu = function(v) {
        open = v
        menu.classList.toggle('open', v)
        // Inline values keep the panel visible when it is opened from the
        // hardware back callback instead of a touch.
        menu.style.opacity = v ? '1' : '0'
        menu.style.pointerEvents = v ? 'all' : 'none'
        if(v && window.scenexeQuickChat) { window.scenexeQuickChat.close() }
        if(v && document.activeElement === chat) { chat.blur() }
      }
      const inGame = function() {
        return page.overlay === 2 && !!gameData.me && !game.dead
      }
      const openChat = function() {
        if(window.scenexeQuickChat) {
          window.scenexeQuickChat.open()
        } else if(inGame()) {
          chat.focus()
        }
      }
      const leave = function() {
        setMenu(false)
        setTimeout(function() { location.reload() }, 50)
      }
      const privacy = function() {
        const url = (window.SCENEXE_CONFIG && window.SCENEXE_CONFIG.privacy) || 'https://github.com/HamdanProfessional/opensource-scenexe'
        window.openExternalLink(url)
      }

      chatBtn.addEventListener('click', function(e) {
        if(!e.isTrusted) { return }
        openChat()
        chatBtn.blur()
      })
      menuBtn.addEventListener('click', function(e) {
        if(!e.isTrusted) { return }
        setMenu(true)
        menuBtn.blur()
      })
      card.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-act]')
        if(!btn) { return }
        const act = btn.dataset.act
        if(act === 'resume') { setMenu(false) }
        else if(act === 'chat') { setMenu(false); openChat() }
        else if(act === 'settings') {
          setMenu(false)
          if(window.scenexeSettings) { window.scenexeSettings.open() }
        } else if(act === 'tips') {
          setMenu(false)
          if(page && page.openTips) { page.openTips() }
        } else if(act === 'safety') {
          setMenu(false)
          const name = prompt('Player name to report or block:')
          if(name) {
            const reason = prompt('What did they do? Leave blank to only block them.')
            if(reason) {
              gameSend(gameCurrentServer.ws, ['chat', `/report ${name} ${reason}`.slice(0, 300)])
              render.addAnnouncement('Report sent to the moderators.', 3500)
            }
            game.block(name)
          }
        } else if(act === 'privacy') {
          privacy()
        } else if(act === 'leave') {
          leave()
        }
        btn.blur()
      })
      menu.addEventListener('click', function(e) {
        if(e.target === menu) { setMenu(false) }
      })

      // Hide the buttons outside a live game (main menu, death screen).
      setInterval(function() {
        const show = inGame()
        bar.classList.toggle('on', show && !open)
        if((page.overlay !== 2 || !gameData.me) && open) { setMenu(false) }
      }, 300)

      // Android's back button first closes whatever is on top.
      window.scenexeBack = function() {
        if(open) { setMenu(false); return true }
        if(window.scenexeQuickChat && window.scenexeQuickChat.isOpen()) { window.scenexeQuickChat.close(); return true }
        if(window.scenexeSettings && window.scenexeSettings.isOpen()) { window.scenexeSettings.close(); return true }
        const auth = document.getElementById('authForm')
        if(auth && auth.classList.contains('open')) { document.getElementById('authCancel').click(); return true }
        const browser = document.getElementById('serverBrowser')
        if(browser && browser.classList.contains('open')) {
          const close = browser.querySelector('[data-act="close"]')
          if(close) { close.click(); return true }
        }
        const tips = document.getElementById('tips')
        if(tips && tips.style.top === '50%') {
          document.getElementById('tipsBack').click(); return true
        }
        const changelog = document.getElementById('changelogFull')
        if(changelog && changelog.style.top === '50%') {
          document.getElementById('changelogBack').click(); return true
        }
        const account = document.getElementById('accountFull')
        if(account && account.style.top === '50%') {
          document.getElementById('accountBack').click(); return true
        }
        const skins = document.getElementById('skinMenu')
        if(skins && skins.classList.contains('open')) {
          const close = skins.querySelector('[data-act="close"]')
          if(close) { close.click(); return true }
        }
        if(inGame()) { return false }
        return false
      }

      return { open: function() { setMenu(true) }, close: function() { setMenu(false) }, isOpen: function() { return open } }
    })()
    window.mobileUI = mobileUI
