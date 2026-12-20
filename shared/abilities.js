module.exports = {
  passiveLevel: 20,
  activeLevel: 40,
  passive: {
    accelerate: { name: 'Accelerate', text: 'Your bullets speed up as they fly.' },
    growth: { name: 'Growing Traps', text: 'Your traps grow bigger over time.' },
    ghost: { name: 'Ghost Rounds', text: 'Enemies can barely see your bullets.' }
  },
  active: {
    heal: { name: 'Heal', text: 'Heals 40% of your health. Upgrades into Adrenaline or Barrier at level 60.', cooldown: 20, level: 40, upgrades: ['adrenaline', 'barrier'] },
    blink: { name: 'Blink', text: 'Teleports you a short way toward your mouse.', cooldown: 10, level: 40 },
    cloak: { name: 'Cloak', text: 'Turns you invisible for 5 seconds. Shooting ends it.', cooldown: 25, level: 40 },
    adrenaline: { name: 'Adrenaline', text: 'Upgrade of Heal. Heals 30% of your health and boosts your movement speed by 40% for 3 seconds.', cooldown: 20, level: 60, parent: 'heal' },
    barrier: { name: 'Barrier', text: 'Upgrade of Heal. Heals 15% of your health and gives a shield that absorbs 40% of your max health for 4 seconds.', cooldown: 24, level: 60, parent: 'heal' }
  }
}
