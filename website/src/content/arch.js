import { WORKS, nameOf } from './works.js'

export default {
  head: ['图纸', 'Drawings'],
  more: ['看图纸', 'See drawings'],
  show: ['学院优秀作品线上展', 'School online exhibition'],
  teacher: ['指导', 'Tutor'],
  partner: ['合作', 'With'],
  // the buildings by id, for the label beside the pointer in the room; their names are the same in both languages
  ...Object.fromEntries(WORKS.map(w => [w.id, { name: [nameOf(w), nameOf(w)] }])),
}
