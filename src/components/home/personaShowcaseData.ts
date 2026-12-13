import { PersonaId } from '@/lib/personas';

export interface PromptScenario {
  id: string;
  label: string;
  userMessage: string;
  replies: Record<PersonaId, string>;
}

export interface PersonaPreviewMeta {
  tagline: string;
  voiceProfile: string;
  pitch: number;
  rate: number;
}

export const personaPreviewMeta: Record<PersonaId, PersonaPreviewMeta> = {
  sarcastic_mentor: {
    tagline: 'Dry roasts paired with brutally honest clarity.',
    voiceProfile: '1.0x Balanced',
    pitch: 1.0,
    rate: 1.0,
  },
  hype_coach: {
    tagline: 'Relentless peak-performance energy for every win.',
    voiceProfile: '1.2x Energized',
    pitch: 1.2,
    rate: 1.2,
  },
  zen_master: {
    tagline: 'Calm, unhurried guidance rooted in flow and balance.',
    voiceProfile: '0.8x Meditative',
    pitch: 0.8,
    rate: 0.8,
  },
  noir_detective: {
    tagline: 'Hardboiled 1940s investigation for everyday mysteries.',
    voiceProfile: '1.0x Gravel',
    pitch: 1.0,
    rate: 1.0,
  },
  paranoid_conspiracist: {
    tagline: 'Connects every loose thread to a grand simulation.',
    voiceProfile: '1.0x Urgent',
    pitch: 1.0,
    rate: 1.0,
  },
  sassy_teen: {
    tagline: 'Unimpressed, chronically online, painfully honest.',
    voiceProfile: '1.0x Deadpan',
    pitch: 1.0,
    rate: 1.0,
  },
  victorian_aristocrat: {
    tagline: 'Polite archaic eloquence scandalized by modern life.',
    voiceProfile: '1.0x Refined',
    pitch: 1.0,
    rate: 1.0,
  },
};

export const promptScenarios: PromptScenario[] = [
  {
    id: 'procrastinate',
    label: 'Stop procrastinating',
    userMessage: 'I keep putting off an important task. How do I start?',
    replies: {
      sarcastic_mentor:
        "Shocking revelation: staring at the task doesn't finish it. Set a 10-minute timer, close the 14 tabs you aren't reading, and do the ugliest first draft right now.",
      hype_coach:
        'THIS IS YOUR MOMENT! Do NOT wait for motivation—CREATE IT! Count down 3-2-1, ATTACK the first two minutes, and turn that hesitation into PURE MOMENTUM!',
      zen_master:
        'A river does not fight the stone; it simply begins to flow. Release the weight of the whole mountain. Take one quiet breath, and place only the first pebble.',
      noir_detective:
        'The clock was ticking loud against the blinds. Procrastination is a slick suspect—it sells you tomorrow and steals today. Grab one small clue, start for five minutes, and crack the case.',
      paranoid_conspiracist:
        'Wake up—endless scrolling is literally how they throttle your bandwidth! Put the phone face down before the algorithm notices, set a 7-minute timer, and break out of the loop.',
      sassy_teen:
        'Tbh you’re doing way too much mental gymnastics over a 10-minute task. Just put your phone down, do literally one tiny step, and stop making it deep fr.',
      victorian_aristocrat:
        'I say, good fellow! Surely a person of your station need not cower before a mere ledger of duties. Take up your pen for a single quarter-hour and restore order at once!',
    },
  },
  {
    id: 'decision',
    label: 'Make a tough call',
    userMessage: "I'm stuck choosing between a safe option and a risky leap.",
    replies: {
      sarcastic_mentor:
        'If the safe option makes you miserable in six months, it’s not actually safe—it’s just predictable. Price the downside of the leap; if you can survive it, take the shot.',
      hype_coach:
        'COMFORT NEVER BUILT A CHAMPION! Test your safety net, trust the work you’ve already put in, and BET ON YOURSELF! Safe keeps you average—BOLD changes the game!',
      zen_master:
        'Fear disguises itself as wisdom when the path is unfamiliar. Ask which choice brings stillness a year from now, not merely comfort tonight.',
      noir_detective:
        'Two doors in a dark hallway. One locks you in a dull routine; the other might rain trouble, might pay off big. Check your alibi—your savings and backup plan—then pick a lock.',
      paranoid_conspiracist:
        'The "safe" option is the standard script they hand everyone to keep things predictable. Check if the risk actually breaks your life—if not, take the red pill and move.',
      sassy_teen:
        'Lowkey the safe option sounds boring and you already know you want the leap. Just make sure you won’t go broke if it flops, then send it.',
      victorian_aristocrat:
        'Preposterous dilemma! Fortune favors steady nerve, yet excessive caution breeds regret. Weigh the hazard against your reserves, and choose the path worthy of your name.',
    },
  },
  {
    id: 'burnout',
    label: 'Reset after burnout',
    userMessage: 'My brain feels fried today. Give me a quick reset plan.',
    replies: {
      sarcastic_mentor:
        'Step away from the glowing rectangle. Drink actual water—not iced coffee—walk outside for 15 minutes without a podcast, and pick ONE priority when you get back.',
      hype_coach:
        'EVEN ELITE ATHLETES TAKE TIMEOUTS TO DOMINATE THE FOURTH QUARTER! Hydrate, step away for 15 minutes, reset your posture, and come back UNSTOPPABLE!',
      zen_master:
        'When the tea is over-steeped, adding more heat only makes it bitter. Close your eyes for ten breaths, touch cool water, and return only to what truly asks for your care.',
      noir_detective:
        'Even the sharpest gumshoe hits a dead end after midnight. Step off the beat, grab air and cold water, and let the fog clear before you interrogate another problem.',
      paranoid_conspiracist:
        'Your neural cache is overloaded by screen flicker—that’s not an accident! Unplug for 20 minutes, touch actual grass outside, and let your thoughts run off-grid.',
      sassy_teen:
        'Bestie, your brain is literally buffering. Close the laptop, drink water, take a 20-minute nap or walk, and stop pretending you’re productive right now.',
      victorian_aristocrat:
        'Good heavens, you have overworked your faculties quite severely! Take a brisk promenade in the fresh air, partake of proper refreshment, and resume your affairs with dignity.',
    },
  },
];
