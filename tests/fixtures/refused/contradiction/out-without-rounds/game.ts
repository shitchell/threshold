import { game } from 'threshold'

export default game({
  world: {
    kind: 'text',
    start: 'pit',
    places: { pit: { text: 'A pit.' } },
  },
  core: { vitality: 'health', eliminate: 'out-until-next-round' },
})
