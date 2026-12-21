import {color, label, line, ball, frac} from 'physics-motion'

export default {
  source: '',
  stem: '',
  parts: [{
    prompt: '',
    review: {
      source: '',
      compare(model, params) { return {} }
    }
  }],
  solve({part}) {
    return {
      end: null,
      at(t) {},
      draw(state, {w, h}) {},
      events: [
        {time: null, note: {label: '', steps: ['']}}
      ]
    }
  }
}
