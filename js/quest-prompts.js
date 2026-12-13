/* LifeOS quest-prompts.js: suggestion chips for next steps (tap, don't type). */
window.QPrompts = (() => {
  'use strict';

  const NEXT = {
    project: ['Work on it for 10 minutes', 'Write down the next 3 steps', 'Ask someone for help', 'Check what is still missing', 'Finish one small part'],
    book: ['Read 10 more pages', 'Read for 10 minutes', 'Read one more chapter'],
    fitness: ['Do my next session', 'Walk for 10 minutes', 'Stretch for 5 minutes', 'Plan my next workout']
  };
  const SMALL = [
    'Open it and look at it for 2 minutes',
    'Do just the first 5 minutes',
    'Write one sentence',
    'Gather what I need',
    'Tell someone what I am doing'
  ];

  return {
    nextSteps: (q) => NEXT[q.type] || NEXT.project,
    smallSteps: () => SMALL
  };
})();