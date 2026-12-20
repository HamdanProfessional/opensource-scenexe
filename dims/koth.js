!function() {
  const TEAMS = [1, 2, 3, 4]
  const teamCodeA = TEAMS.splice(Math.floor(Math.random() * 4), 1)[0]
  const teamCodeB = TEAMS.splice(Math.floor(Math.random() * 3), 1)[0]
  const HILL_RADIUS = 900
  const HILL_RADIUS_SQ = HILL_RADIUS * HILL_RADIUS
  const WIN_SCORE = 100
  const dim = dimension.create({
    mapSize: 4200,
    name: 'koth',
    type: 'koth',
    freeJoin: true,
    displayName: 'King of the Hill',
    entryMessage: 'Entering King of the Hill...',
    displayColor: 4,
    teamCodeA: teamCodeA,
    teamCodeB: teamCodeB,
    walls: [
      [-3850, 0, 350, 4200, teamCodeA],
      [3850, 0, 350, 4200, teamCodeB]
    ],
    gates: [],
    ...mainModeLook,
    maxPolygonSides: 13,
    maxPolygonCount: 120,
    spawnPlayer: function(team, tank) {
      const code = (team === teamCodeA || team === teamCodeB) ? team : (Math.random() < 0.5 ? teamCodeA : teamCodeB)
      tank.team = code
      if(tank.ws && tank.ws.data) { tank.ws.data.lastTeam = code }
      const side = code === teamCodeA ? -1 : 1
      return [side * (2300 + Math.random() * 700), (2 * Math.random() - 1) * 2500]
    }
  })
  const state = { scoreA: 0, scoreB: 0, hillRadius: HILL_RADIUS, winScore: WIN_SCORE, teamCodeA: teamCodeA, teamCodeB: teamCodeB }
  dim.koth = state
  let lastAnnounce = 0
  const isPlayer = function(t) {
    return t.alive !== false && t.ws && t.ws.data && t.ws.data.isPlayer
  }
  dim.every(function() {
    let a = 0, b = 0
    for(const t of dim.tanks) {
      if(!isPlayer(t)) { continue }
      const inHill = t.x * t.x + t.y * t.y <= HILL_RADIUS_SQ
      if(inHill) {
        if(!t.inKoth) {
          t.inKoth = true
          if(t.ws && t.ws.sendPacket) {
            t.ws.sendPacket('announcement', 'King of the Hill: hold the hill to earn points for your team!')
          }
        }
        if(t.team === teamCodeA) { a ++ }
        else if(t.team === teamCodeB) { b ++ }
      } else if(t.inKoth) {
        t.inKoth = false
      }
    }
    if(a === b) { return }
    if(a > b) { state.scoreA += Math.min(3, a - b) }
    else { state.scoreB += Math.min(3, b - a) }
    const nameA = TEAM_NAMES[teamCodeA], nameB = TEAM_NAMES[teamCodeB]
    if(state.scoreA >= WIN_SCORE) {
      dim.broadcast(`King of the Hill: ${nameA} team wins ${state.scoreA} to ${state.scoreB}! The hill resets.`)
      state.scoreA = state.scoreB = 0
      lastAnnounce = 0
      return
    }
    if(state.scoreB >= WIN_SCORE) {
      dim.broadcast(`King of the Hill: ${nameB} team wins ${state.scoreB} to ${state.scoreA}! The hill resets.`)
      state.scoreA = state.scoreB = 0
      lastAnnounce = 0
      return
    }
    const total = state.scoreA + state.scoreB
    if(total - lastAnnounce >= 10) {
      lastAnnounce = total
      dim.broadcast(`King of the Hill: ${nameA} ${state.scoreA} - ${state.scoreB} ${nameB}`)
    }
  }, 1000)
  spawnCenterPolygon(dim)
}()
