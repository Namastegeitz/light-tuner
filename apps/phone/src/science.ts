/** "Why it works". The only place that names studies and researchers. Exempt from the wording test. */
import studies from '@light-tuner/core/studies' with { type: 'json' };
import { $, el } from './dom.ts';
import { whenOpened } from './panels.ts';

/** What each part of the app rests on: part, how sure, what was found, source, link. */
const PARTS: [string, string, string, string, string][] = [
  ['Warm, dim evenings', 'Strong', 'An expert panel advises keeping body-clock light very low for the last 3 hours before bed, and bright by day. That limit counts all the light in the room, not only your screen.', 'Brown and colleagues, PLOS Biology, 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8929548'],
  ['Warm color alone is not enough', 'Moderate', 'In 167 young adults, Night Shift by itself did not improve sleep. Dimming, and putting the phone down, matter too.', 'Duraccio and colleagues, Sleep Health, 2021', 'https://www.eurekalert.org/news-releases/642949'],
  ['Cells in the eye set your clock', 'Foundation', 'Brown University researchers found light-sensing cells in the rat retina that report to the body clock. They respond most to blue-green light.', 'Berson, Dunn and Takao, Science, 2002', 'https://pubmed.ncbi.nlm.nih.gov/11834835/'],
  ['Go outside', 'Large, but a link only', 'Among more than 400,000 UK adults, more daylight hours outdoors went with better mood and sleep. The 10 and 20 minute timers follow public advice from Stanford’s Andrew Huberman, not a trial.', 'Burns and colleagues, Journal of Affective Disorders, 2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8892387'],
  ['Breathe', 'Moderate', 'Stanford researchers tested 5 minutes a day for 28 days in 108 people. Slow double-inhale sighs lifted mood more than mindfulness did. Sleep did not change.', 'Balban, Spiegel, Huberman and colleagues, Cell Reports Medicine, 2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947'],
  ['Rest my eyes', 'Mixed', 'A major review says better blinking and regular breaks may ease screen strain, and blue-light blocking does not appear to. The wide-view step is a Huberman suggestion; we found no trial of it.', 'TFOS Lifestyle Workshop, The Ocular Surface, 2023', 'https://publications.aston.ac.uk/id/eprint/45013'],
  ['Fade to dark', 'Small study', 'Ten healthy adults slept a night in room light and ten in near-darkness. Room light raised heart rate and next-morning insulin resistance.', 'Mason, Zee and colleagues, PNAS, 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8944904'],
  ['What this app does not do', 'Not included', 'Eye-nerve regrowth work from Huberman’s Stanford lab used gene therapy in mice. Red-light eyesight studies used special lamps, about 1,000 times stronger than a phone and at a color a phone cannot make. A phone can do neither, and some red-light devices have been linked to eye damage in children.', 'Lim, Huberman and colleagues, Nature Neuroscience, 2016', 'https://www.nei.nih.gov/about/news-and-events/news/use-it-or-lose-it-visual-activity-regenerates-neural-connections-between-eye-and-brain'],
];

const link = (href: string, text: string) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

export function wireScience(): void {
  let done = false;
  whenOpened('why', () => {
    if (done) return;
    done = true;
    const topics = [...new Set(studies.map((s) => s.topic))];
    $('#studies').append(
      ...PARTS.map(([part, sure, found, source, href]) => el('div', { class: 'study' }, el('b', {}, part), el('i', {}, `Evidence: ${sure}`), el('span', {}, found), link(href, source))),
      el('p', { class: 'fix' }, el('b', {}, 'About the percentages.'), ' “Cuts body-clock light by about 75%” is an estimate based on measurements of one phone. It compares your screen’s color with plain white, and leaves out the rest of the room.'),
      el('h3', { class: 'sub' }, `About the science: all ${studies.length} studies`),
      el('p', {}, 'A selection of leading studies, not a full review. Tap a topic to open it.'),
      ...topics.map((t) => el('details', {}, el('summary', {}, t), ...studies.filter((s) => s.topic === t).map((s) =>
        el('div', { class: 'study' }, el('b', {}, s.study), el('i', {}, `${s.weight[0]!.toUpperCase()}${s.weight.slice(1)}. ${s.design}`), el('span', {}, s.finding), link(s.link, `${s.journal}, ${s.year}`))))),
    );
  });
}
