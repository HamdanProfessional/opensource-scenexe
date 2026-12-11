module.exports = {
  passiveLevel: 20,
  activeLevel: 40,
  passive: {
    accelerate: { name: 'Accelerate', text: 'Your bullets speed up as they fly.' },
    growth: { name: 'Growing Traps', text: 'Your traps grow bigger over time.' },
    ghost: { name: 'Ghost Rounds', text: 'Enemies can barely see your bullets.' }
  },
  active: {
    heal: { name: 'Heal', text: 'Heals 40% of your health.', cooldown: 20 },
    blink: { name: 'Blink', text: 'Teleports you a short way toward your mouse.', cooldown: 10 },
    cloak: { name: 'Cloak', text: 'Turns you invisible for 5 seconds. Shooting ends it.', cooldown: 25 }
  }
}
