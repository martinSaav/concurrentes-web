import { Section } from '../content';

export const QUIZ: Section = {
  slug: 'quiz',
  title: 'Quiz mode',
  short: 'Quiz',
  icon: '🎯',
  color: '#ec4899',
  tag: 'Self-assessment',
  tagline: 'Final-exam style questions by section, with the pitfalls explained.',
  topics: [
    {
      title: 'Self-assessment before the final',
      widget: 'quiz-detail',
      html: `
<p>Pick a <strong>section</strong> (or "All") and answer. Each question tells you whether you got it right and explains <strong>the pitfall</strong> people usually fall into. The options are shuffled on every attempt, so memorizing the letter won't help.</p>
<span class="tip">If you miss one, don't just move on: read the explanation and go back to that section of the summary. With the search (<strong>Ctrl K</strong>) you get straight to the topic.</span>`,
    },
  ],
};
