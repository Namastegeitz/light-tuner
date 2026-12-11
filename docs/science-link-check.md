# Science link check

Checked 2026-12-11 against `docs/BRIEF.md`, Part 2. Results are in `packages/core/data/studies.json`.

33 studies: 28 confirmed, 5 corrected, 0 not verified.

"Abstract only" means the full paper was not free to read, so the finding was checked against the official abstract.

| Study | Link status | Matches brief | What differed |
| --- | --- | --- | --- |
| Brown 2022, PLOS Biology | OK | Yes | |
| Brainard 2001, J Neuroscience | OK | Yes | |
| Thapan 2001, J Physiology | OK | Yes | |
| Schöllhorn 2023, Communications Biology | OK | **No** | Faster sleep onset was significant only at the brightest of four screen settings, not at phone or tablet brightness. Less melatonin suppression held at all four |
| Chang 2015, PNAS | OK | Yes | 12 people |
| Blume 2024, Nature Human Behaviour | OK | Yes | |
| Duraccio 2021 (BYU), Sleep Health | OK, press release | Yes | Abstract only. Paper: pubmed.ncbi.nlm.nih.gov/33867308 |
| Hartstein 2024 (National Sleep Foundation), Sleep Health | Penn State page refused the check (403). Replaced with the free full paper on PMC | Yes | |
| Windred 2024, PNAS | UK Biobank page refused the check (403). Replaced with the free full paper on PMC | Yes | |
| O'Hagan 2016, Eye | OK | Yes | |
| SCHEER 2018, European Commission | OK, PDF | Yes | |
| Singh 2023, Cochrane | **Dead (404)**. Replaced with the working Cochrane page | **No** | Brief: "probably" no relief. Review: "may" make no difference, low certainty. Weight lowered from strong to moderate. Abstract and Cochrane summary only |
| Shinhmar 2021, Scientific Reports | OK | Yes | The "morning only" result rests on 6 people tested in the afternoon |
| Robinson 2026, PLOS One | OK | Yes | Brief left out that the plain LED lamp group got 33% worse |
| Boyer 2024 (LIGHTSITE III), Retina | OK | Yes | |
| Henein and Steel 2021, Cochrane | OK | **No** | Brief: 96 eyes. Review: 90 people, 106 eyes enrolled. 96 is the count in one sub-analysis. One of the two trials used 505 nm blue-green light, not red |
| Kim 2022 (Protocol AE), Ophthalmology Retina | OK | Yes | |
| Grewal 2020, J Clinical Medicine | OK | Yes | 35 of 42 finished, no comparison group. The small gain is within normal test variation |
| Liao 2025, JAMA Ophthalmology | OK | Yes | |
| Ostrin 2024, Ophthalmic and Physiological Optics | OK | Yes | A 2026 follow-up tested four devices: pubmed.ncbi.nlm.nih.gov/41642586 |
| He 2015, JAMA | OK, redirects | Yes | Abstract only |
| Ha 2025, JAMA Network Open | OK | Yes | |
| Torii 2017, EBioMedicine | OK | Yes | |
| Grytz 2026 (UAB and Cincinnati Children's), Cell Reports Medicine | OK, hospital summary | Yes, but incomplete | Brief did not say it was in tree shrews, not people. Lead authors have patents pending. Paper: pmc.ncbi.nlm.nih.gov/articles/PMC13589487 |
| Talens-Estarelles 2023, Contact Lens and Anterior Eye | OK | Yes | Abstract only. Symptoms improved, physical signs did not |
| Johnson and Rosenfield 2023 | SUNY page refused the check (403). Replaced with PubMed | **No**, source name only | Brief gives SUNY as the source. The paper is in Optometry and Vision Science. The finding is right. Abstract only |
| Lim 2016, Nature Neuroscience | OK, redirects to the new NEI address | Yes | Paper: pmc.ncbi.nlm.nih.gov/articles/PMC5708130 |
| Balban 2023, Cell Reports Medicine | OK | Yes | The gain was in positive mood. Anxiety and negative mood fell equally with mindfulness |
| Berson 2002, Science | Harvard ADS page could not be read automatically. Replaced with PubMed | Yes | Abstract only |
| Fernandez 2018, Cell | OK | Yes | Work listed mainly under Johns Hopkins. NIMH is the lead authors' later address and a funder |
| Burns 2021, J Affective Disorders | OK | Yes | |
| Mason 2022, PNAS | OK | **No** | Brief reads as if all 20 slept in 100 lux light. Only 10 did. The other 10 slept in near darkness |
| Wolffsohn 2023 (TFOS), The Ocular Surface | OK | Yes | Abstract only |

## Advice rows, not studies

Checked, but left out of `studies.json` because they are advice, not research.

| Row in the brief | Link status | Matches brief | What differed |
| --- | --- | --- | --- |
| Huberman newsletter, morning light | OK, redirects | Yes | Says "at least" 15 to 20 minutes when overcast |
| Huberman newsletter, evening light and Samer Hattar | Same page | Yes | |
| Huberman podcast, widening your gaze | No link in brief. Found: hubermanlab.com/episode/tools-for-managing-stress-and-anxiety | Yes | |
| Huberman podcast with Glen Jeffery, 670 nm | No link in brief. Found: hubermanlab.com/episode/red-light-to-improve-metabolism-and-harmful-effects-of-led-glen-jeffery | Yes | The episode transcript covers 670 nm and a weaker effect under 40. The "morning" part was found in the newsletter, not located in this transcript |

## Weights set during this check

The brief gave no weight for these, so they are a judgement: Balban and TFOS moderate, Mason early, Burns association only, Berson, Fernandez and Lim background. Henein 2021 ("strong review, weak evidence" in the brief) is set to early.
