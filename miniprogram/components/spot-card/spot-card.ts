import { SpotCardVM } from '../../types/citywalk'

Component({
  properties: {
    spot: {
      type: Object,
      value: {},
    },
    checked: {
      type: Boolean,
      value: false,
    },
    favorite: {
      type: Boolean,
      value: false,
    },
    delay: {
      type: Number,
      value: 0,
    },
  },
  methods: {
    onCardTap() {
      const spot = this.data.spot as SpotCardVM
      if (!spot || !spot.id) {
        return
      }
      this.triggerEvent('select', { id: spot.id })
    },
  },
})
