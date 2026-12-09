/**
 * TEACH-BACK CONTENT QA — every real misconception must be teachable to offline Sprout.
 *
 * For each of the 24 misconceptions this drives the PUBLIC API (`sproutOpening` / `sproutReply`
 * from src/ai — offline in tests because no API key is set) through realistic conversations:
 *
 *   GOOD  — 4+ learner explanations in varied 8th–10th-grade voices (terse, wordy, analogy,
 *           typo-ridden), each split into 1–4 natural messages. Sprout must reach `understood`
 *           within those turns and never cry "misconception" at a correct explanation.
 *   BAD   — 2 messages that restate the misconception in new words. Sprout must detect it
 *           (`misconceptionDetected`) and never reach `understood`, even after a good start.
 *   OFF   — an off-topic / "idk" message. Sprout must answer kindly with a scaffold
 *           (a question or hint), credit nothing and flag nothing.
 *
 * Every Sprout reply is also checked for template glitches (undefined, braces, doubled
 * punctuation, unbalanced quotes, lower-case starts), repetition and length (1–3 sentences).
 * Learner texts are deliberately NOT copies of the key-idea statements.
 */
import { describe, expect, it } from 'vitest';
import { DOMAINS } from '../content';
import type { Domain, Misconception } from '../content/schema';
import { sproutOpening, sproutReply, type SproutResult, type SproutTurn } from './index';

interface Case {
  /** Correct explanations: each is 1–4 learner messages. Tagged by style for readable failures. */
  good: { style: 'terse' | 'wordy' | 'analogy' | 'typo' | 'extra'; turns: string[] }[];
  /** Restatements of the misconception (each a single message). */
  bad: [string, string, ...string[]];
  /** Off-topic or "I don't know". */
  off: string;
}

const CASES: Record<string, Case> = {
  /* ================================================================ MATH */
  'math.mc.bigger-denominator': {
    good: [
      { style: 'terse', turns: ['bottom number = how many slices', 'more slices means smaller slices', 'so look at how much pizza you get, not just which number is bigger'] },
      {
        style: 'wordy',
        turns: [
          "Okay so the denominator tells you how many equal parts the whole thing got split into. If you split a pizza into 8 slices instead of 6, every slice has to be smaller because it's the same pizza shared out more ways. So one eighth is actually less pizza than one sixth, you can't just compare 8 and 6 like normal numbers.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Imagine sharing one chocolate bar with 8 friends versus with 6 friends. With 8 people everybody gets a smaller bit.',
          "The bottom number is just how many people are sharing the bar, it's not how much you get.",
          'If you draw both on the same size bar you can see 1/6 covers more of it.',
        ],
      },
      {
        style: 'typo',
        turns: [
          'the denominater tells you how many peices its cut into',
          'the more peices there are the smaller each one gets',
          'so think about the actual amount of the hole thing, 1/8 is a smaller amount than 1/6',
        ],
      },
    ],
    bad: ['1/8 is more because 8 is a bigger number than 6', 'the bigger the bottom number the bigger the fraction, so eighths beat sixths'],
    off: 'can we talk about minecraft instead',
  },

  'math.mc.add-across': {
    good: [
      { style: 'terse', turns: ['you need a common denominator first', "the bottom just says what size the pieces are so you don't add it", "and 2/5 is less than 1/2 so it can't be the answer"] },
      {
        style: 'wordy',
        turns: [
          "You can't add the bottoms because the denominator is the size of the slices, like halves or thirds. You have to change both into sixths first so the pieces are the same size, then 3/6 + 2/6 = 5/6. And 2/5 is smaller than 1/2 which makes no sense because you added more on.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "Its like adding 1 dollar and 1 euro, you can't just say 2 of something because they're different sizes.",
          'So you turn halves and thirds into sixths, which are the same size pieces, and only add the tops: 3/6 + 2/6 = 5/6.',
          "Also if you have half a pizza and get more pizza you can't end up with less than half, and 2/5 is less than half.",
        ],
      },
      {
        style: 'typo',
        turns: [
          'you cant add the denominaters, they tell you the size of the peices',
          'make them the same denominator first, so 1/2 is 3/6 and 1/3 is 2/6',
          'the answer has to be bigger then 1/2 because your adding to it',
        ],
      },
    ],
    bad: ['1/2 + 1/3 = 2/5 because you add the top numbers and then add the bottom numbers', 'you just add straight across, 1+1 on top and 2+3 on the bottom'],
    off: 'idk',
  },

  'math.mc.longer-decimal-larger': {
    good: [
      { style: 'terse', turns: ['compare the tenths first, 5 tenths beats 1 tenth', '0.5 is the same as 0.500', "more digits doesn't mean bigger"] },
      {
        style: 'wordy',
        turns: [
          "You have to look at the first digit after the decimal point because that's the tenths and it's worth the most. 0.5 has 5 tenths and 0.125 only has 1 tenth. If you want them the same length you can write 0.5 as 0.500, and then 500 thousandths is clearly more than 125 thousandths. Having more digits just means you're adding tinier and tinier bits, it doesn't make the number bigger.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Think of money: 0.5 is like 50 cents but 0.125 is only about 12 cents.',
          'The first number after the point matters most, 5 is way more than 1 there.',
          'Extra digits are just smaller and smaller bits, like fractions of a cent.',
          "Plus you can add zeros, 0.5 = 0.500, it doesn't change.",
        ],
      },
      {
        style: 'typo',
        turns: [
          'look at the tenths place first, 0.5 has 5 tenths and 0.125 has 1',
          'you can put zeros on the end so its 0.500 vs 0.125',
          'having more decimel places dosent make it bigger, the extra digits are tiny',
        ],
      },
    ],
    bad: ['0.125 is bigger because it has more digits after the decimal', '125 is bigger than 5, so 0.125 is the bigger number'],
    off: "what's for lunch today",
  },

  'math.mc.shorter-decimal-larger': {
    good: [
      { style: 'terse', turns: ['0.3 is 0.30', '0.45 has 4 tenths and 0.3 only has 3', 'the 5 hundredths are extra on top'] },
      {
        style: 'wordy',
        turns: [
          'If you add a zero to 0.3 it becomes 0.30, so now both numbers are in hundredths and you can compare 30 and 45. Also just look at the tenths digit: 0.45 has four tenths and 0.3 has three tenths, so 0.45 wins before you even get to the hundredths. The 5 hundredths are just a little extra added on, they don\'t make the number smaller.',
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like money. 0.3 dollars is 30 cents and 0.45 is 45 cents.",
          'Would you rather have 30 cents or 45 cents? Obviously 45.',
          'The first digit is the dimes, 4 dimes beats 3 dimes, and the 5 is just extra pennies on top.',
        ],
      },
      {
        style: 'typo',
        turns: [
          'you can add a zero so 0.3 is the same as 0.30',
          'then compair the tenths, 4 tenths is more then 3 tenths',
          'more decimal places dont make it smaller, the hundreths just add a bit more',
        ],
      },
    ],
    bad: ["0.3 is bigger because it's in tenths and tenths are bigger than hundredths", "the shorter decimal is bigger, 0.45 is longer so it's smaller"],
    off: 'i dont know',
  },

  'math.mc.mult-makes-bigger': {
    good: [
      { style: 'terse', turns: ['times 1/2 just means half of it', 'if you multiply by something less than 1 it gets smaller', 'bigger than 1 makes it grow, exactly 1 keeps it the same'] },
      {
        style: 'wordy',
        turns: [
          "Multiplying only makes things bigger when the number you multiply by is bigger than 1. Like 12 × 1/2 means half of 12, which is 6, so it went down. Multiplying by 1 keeps it the same, and anything between 0 and 1 shrinks it. So it's more like scaling a picture up or down than always adding more.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Think of a photocopier zoom. 200% makes it bigger, 100% stays the same, 50% makes it smaller.',
          'Multiplying is the same, × 0.5 is like the 50% setting so you get half of the number.',
          'So multiplying by a number less than one makes the answer smaller.',
        ],
      },
      {
        style: 'typo',
        turns: [
          'multipling by a fraction is like taking part of the number, 12 x 1/2 is half of 12',
          'so when you times by a number smaller than 1 the answer shrinks',
          'if its bigger than one it gets bigger and times 1 its the same',
        ],
      },
    ],
    bad: ["multiplying always makes the answer bigger, that's what times means", "the answer has to be bigger than what you started with because you're multiplying"],
    off: 'do you like football',
  },

  'math.mc.additive-proportion': {
    good: [
      { style: 'terse', turns: ['you have to multiply both sides by the same number', 'the width went from 4 to 6 which is times 1.5, so the height is 6 times 1.5 = 9', 'adding 2 to both squishes the picture'] },
      {
        style: 'wordy',
        turns: [
          'Keeping the same shape means the height stays the same number of times bigger than the width, not the same difference. 6 is 1.5 times 4, so you multiply 6 by 1.5 too and get 9. If you just add 2 to both you get 6 by 8 which is a different, squatter shape. So you scale both measurements by the same factor.',
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like a recipe. If you double the flour you have to double the milk too, not just add one more cup of each.",
          'Adding the same amount to both messes up the recipe because the ratio changes.',
          'For the picture, 4 to 6 is times one and a half, so the height goes 6 to 9.',
        ],
      },
      {
        style: 'typo',
        turns: [
          'you cant add the same number, you have to multiply both by the same amount',
          '4 x 1.5 = 6 so 6 x 1.5 = 9, its 9 tall',
          '6 by 8 would look squashed compared to the orignal',
        ],
      },
    ],
    bad: ['the width went up by 2 so the height goes up by 2 too, so 8', 'just add the same amount to both sides so it stays fair'],
    off: 'my dog ate my homework lol',
  },

  'math.mc.equals-do-something': {
    good: [
      { style: 'terse', turns: ['= means both sides are the same amount', 'like a balance scale', '8+4 is 12 so the right side has to be 12 too, 7+5=12'] },
      {
        style: 'wordy',
        turns: [
          "The equals sign doesn't mean 'write the answer next', it means the left side and the right side have the same value. So 8 + 4 is 12, and the box plus 5 also has to make 12, which means the box is 7. You can check it: 8 + 4 = 12 and 7 + 5 = 12. It's like a see-saw that has to stay level.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Think of the equals sign as the middle of a balance scale.',
          'Both sides have to weigh the same or it tips over.',
          'Left side is 8 + 4 = 12, so the right side needs 7 + 5 to also be 12.',
        ],
      },
      {
        style: 'typo',
        turns: ['the equal sign means both sides are worth the same', 'its like a scale that has to ballance', 'so the box is 7 cuz 7+5 makes 12 just like 8+4'],
      },
    ],
    bad: ['the box is 12 because 8 + 4 = 12, the equals sign is where the answer goes', "you just add up all the numbers before the equals sign and that's the answer"],
    off: 'what is your favourite colour',
  },

  'math.mc.variable-as-label': {
    good: [
      { style: 'terse', turns: ['S is the number of students, not the word students', "try 10 professors, that's 60 students", "so it's S = 6P"] },
      {
        style: 'wordy',
        turns: [
          'The letters stand for numbers, so S is how many students there are and P is how many professors. If there are 10 professors there should be 60 students. But 6S = P would say 6 times 60 is 10, which is impossible. There are more students, so you need to multiply the professors by 6 to get the students: S = 6P.',
        ],
      },
      {
        style: 'analogy',
        turns: [
          "A letter is like an empty box that a number goes in, it's not a picture of a student.",
          'Say there are 2 professors, then there are 12 students.',
          'So students = 6 times professors, S = 6P.',
        ],
      },
      {
        style: 'typo',
        turns: ['the letter is for the number of studants, like an amount', 'if there were 10 profesors there would be 60 students', 'so you times the profesors by 6, S = 6P'],
      },
    ],
    bad: ['S means students and P means professors, so 6S = P says 6 students for each professor', 'the 6 goes next to the S because there are 6 students, so 6S = P'],
    off: 'can i go to the bathroom',
  },

  'math.mc.conjoin': {
    good: [
      { style: 'terse', turns: ['you can only add like terms', '2a + 3b is already as simple as it gets', 'ab means a times b which is totally different'] },
      {
        style: 'wordy',
        turns: [
          "You can only combine terms with the same letter, like 2a + 3a = 5a, because they're the same kind of thing. a and b are different unknowns, so 2a + 3b can't be squashed together and that's actually the final answer even with a plus sign in it. Also 5ab means 5 times a times b, so if a = 1 and b = 10 you get 50, but 2a + 3b would be 32.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like 2 apples plus 3 bananas. You can't say you have 5 apple-bananas.",
          'You can only add things that are the same type, like 2 apples + 3 apples is 5 apples.',
          "So 2a + 3b just stays like that, it's done. And ab would mean a times b, which is something else.",
        ],
      },
      {
        style: 'typo',
        turns: ['you can only combine like terms, a and b arent the same', '2a+3b is allready finished, you cant simplfy it', '5ab is 5 times a times b, plug in numbers and its different'],
      },
    ],
    bad: ['2a + 3b = 5ab because you add the numbers and put the letters together', "it isn't finished until you combine everything into one term"],
    off: 'bruh',
  },

  /* ============================================================= PHYSICS */
  'phys.mc.impetus': {
    good: [
      { style: 'terse', turns: ['friction is what slows it down', 'with no friction it would keep going forever', 'you only need a force to change how it moves'] },
      {
        style: 'wordy',
        turns: [
          "Things don't stop because the push runs out, they stop because friction and air resistance are pushing back against them the whole time. If you slid a puck on perfectly smooth ice with nothing to rub against, it would just keep sliding at the same speed in a straight line. A force is only needed to change the motion, like speeding it up, slowing it down or turning it.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Think about a hockey puck on ice vs on carpet. On carpet it stops fast, on ice it goes way further.',
          'The difference is friction, the carpet rubs against it way more.',
          'In space where there is no friction, a ball would just keep going forever. You need a force to change its speed or direction, not to keep it moving.',
        ],
      },
      {
        style: 'typo',
        turns: ['it slows down becuase of fricton and air resistence', 'if nothing slowed it down it would keep moving at the same speed', 'forces change motion, they dont keep it going'],
      },
    ],
    bad: ['it stops because the force from your push runs out', 'it needs a constant force to keep moving, otherwise it slows down'],
    off: "I'm hungry",
  },

  'phys.mc.force-velocity': {
    good: [
      { style: 'terse', turns: ['a constant force makes it keep speeding up', "if it's going at a steady speed the forces are balanced", 'force decides acceleration, not speed'] },
      {
        style: 'wordy',
        turns: [
          "If you keep pushing with the same unbalanced force, the cart doesn't settle at one speed, it just keeps getting faster and faster. When you're pushing a scooter at a steady speed, it's because your push is cancelled out by friction, so the net force is zero. Force changes how fast the speed changes, F = ma, it doesn't set the speed itself.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "Imagine a rocket in space with the engine on. It doesn't cruise, it keeps picking up speed the whole time.",
          'On Earth, a car at a steady speed has the engine force balanced by friction and air drag.',
          'So force is linked to acceleration, a bigger force gives a bigger acceleration.',
        ],
      },
      {
        style: 'typo',
        turns: ['a constant force makes it accelerate, it keeps going faster and faster', 'steady speed means the forces are ballanced', 'F=ma so the force sets the acceleration not the velocity'],
      },
    ],
    bad: ['if you push with the same force it goes at the same speed', 'the harder you push the faster it goes, so speed depends on the force'],
    off: 'can you play music',
  },

  'phys.mc.heavier-falls-faster': {
    good: [
      { style: 'terse', turns: ['they land at the same time', 'heavier is pulled harder but is harder to speed up, so it cancels', 'feathers are slow because of air resistance'] },
      {
        style: 'wordy',
        turns: [
          "If there's no air in the way, a heavy ball and a light ball hit the ground together because they both speed up at 9.8 m/s². Gravity does pull harder on the heavy one, but it has more mass so it's harder to get moving, and those two things cancel out. A feather only falls slowly because the air pushes up on it a lot, not because it's light.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'On the moon an astronaut dropped a hammer and a feather and they landed at the same time.',
          "There's no air there, so it's the air that slows the feather on Earth.",
          'The hammer gets a bigger pull but it also has more mass to move, so they speed up the same.',
        ],
      },
      {
        style: 'typo',
        turns: ['they hit the ground at the same time if theres no air', 'the heavy one gets pulled more but its got more mass so its harder to accelerate', 'a feather is slow cause of air resistence not its wieght'],
      },
    ],
    bad: ['the heavier ball hits the ground first because it weighs more', 'a light ball takes longer to fall than a heavy one'],
    off: 'idk',
  },

  'phys.mc.zero-velocity-zero-accel': {
    good: [
      { style: 'terse', turns: ['acceleration is how fast the velocity changes', 'gravity is still pulling it down at the top', "it's only stopped for an instant"] },
      {
        style: 'wordy',
        turns: [
          "Velocity and acceleration aren't the same thing. Acceleration is how quickly the velocity is changing. At the top the ball is stopped for just a split second, but its velocity is switching from going up to going down, so it's still changing. Gravity never turns off, so the acceleration is still 9.8 m/s² downward the whole time.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like a car changing from reverse to forward. For a moment it's stopped but it's still being pushed.",
          'The ball at the top is the same, its speed is changing from up to down.',
          "Gravity keeps pulling the whole time, so it's still accelerating at 9.8.",
        ],
      },
      {
        style: 'typo',
        turns: ['acceleraton is the change in velocity, not the velocity itself', 'gravity is always pulling it, even at the very top', 'its zero speed only for a split second'],
      },
    ],
    bad: ["at the top it's not moving so the acceleration is zero", "it stops at the top, so it can't be accelerating"],
    off: 'what time is it',
  },

  'phys.mc.bigger-pushes-harder': {
    good: [
      { style: 'terse', turns: ['they push on each other with equal force', "it doesn't matter which one is bigger", "the car gets more acceleration because it's lighter"] },
      {
        style: 'wordy',
        turns: [
          "In a crash the truck and the car push on each other with exactly the same size force, just in opposite directions. That's Newton's third law, and it's true no matter how big or fast they are, because it's one interaction. The car gets wrecked more because it has way less mass, so the same force gives it a much bigger acceleration.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'If you punch a wall, your hand hurts because the wall hits your hand back just as hard.',
          "It's the same in the crash: the forces come in pairs and are equal.",
          "The car is lighter, so the same force changes its speed a lot more than the truck's.",
        ],
      },
      {
        style: 'typo',
        turns: ['the forces are equal and oposite, newtons 3rd law', 'it dosent matter which is bigger, they push each other the same', 'the car has less mass so it accelarates more'],
      },
    ],
    bad: ["the truck hits harder because it's bigger and heavier", "the car pushes back with less force since it's smaller"],
    off: 'tell me a joke',
  },

  'phys.mc.curved-memory': {
    good: [
      { style: 'terse', turns: ['it goes straight once it leaves', 'nothing is pushing it sideways anymore', 'it keeps going in the direction it was moving at the exit'] },
      {
        style: 'wordy',
        turns: [
          "Inside the tube, the wall keeps pushing the ball sideways, which is what makes it curve. The moment it comes out, there's nothing pushing it sideways anymore, so it can't keep turning. It just flies off in a straight line in whatever direction it was heading at the exit, with the same speed.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like swinging a ball on a string and letting go. It doesn't keep circling, it flies off straight.",
          "The string was the thing pulling it round, and once that's gone nothing turns it.",
          'So it just carries on in the same direction it was going when you let go.',
        ],
      },
      {
        style: 'typo',
        turns: ['when it exits the tube it goes in a strait line', 'theres no force to make it curve anymore', 'it just keeps going the way it was already moving'],
      },
    ],
    bad: ['it keeps curving for a bit after it leaves the tube', 'the ball remembers the curve so it spirals a little more'],
    off: 'i like turtles',
  },

  'phys.mc.centrifugal': {
    good: [
      { style: 'terse', turns: ['the string pulls it toward the center', 'if the string breaks it flies off at a tangent', 'the outward feeling is just inertia'] },
      {
        style: 'wordy',
        turns: [
          'When you swing a stone on a string, the string is actually pulling it inward, toward the middle, the whole time. Nothing is pulling it outward. If the string snaps, the stone goes off in a straight line in the direction it was moving at that moment. In a car going round a bend you feel pushed out, but really your body just wants to keep going straight and the door is pushing you in.',
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Think of a car taking a sharp turn. You slide toward the door, but nothing is pushing you out.',
          "Your body is trying to keep going straight, that's inertia, and the car turns under you.",
          "The door then pushes you inward so you go round with the car. If the door wasn't there you'd carry on in a straight line.",
        ],
      },
      {
        style: 'typo',
        turns: ['theres no outward force, the string pulls it to the centre', 'if you let go it goes off in a strait line along the tangent', 'you feel pushed out because of inertia, your body wants to go strait'],
      },
    ],
    bad: ['a centrifugal force pulls it outward when you spin it', 'if the string breaks the stone flies straight outward away from the center'],
    off: 'i have no idea',
  },

  'phys.mc.passive-surfaces': {
    good: [
      { style: 'terse', turns: ['the table pushes up on the book', 'that push balances gravity', 'the table squishes a tiny bit like a spring'] },
      {
        style: 'wordy',
        turns: [
          'The table is actually pushing up on the book with a force called the normal force. It has to, because gravity is pulling the book down, and if nothing pushed back the book would fall through. The two forces are equal and opposite so the book stays still. The table does this because it bends a tiny bit, like a really stiff spring, and pushes back.',
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Think of putting a book on a trampoline. It sinks in and the trampoline pushes it back up.',
          "A table does the same thing, just way less, you can't see it bend.",
          "The upward push is exactly as big as the weight, so they cancel and the book doesn't move.",
        ],
      },
      {
        style: 'typo',
        turns: ['the table pushes upwards on the book, its called the normal force', 'the push up and gravity are ballanced so it dosent move', 'the table compreses a tiny bit like a spring'],
      },
    ],
    bad: ["the table just holds the book up, it doesn't push on it", "tables can't push because they're not alive"],
    off: "what's the weather like",
  },

  /* ============================================================= BIOLOGY */
  'bio.mc.need-driven': {
    good: [
      { style: 'terse', turns: ['some moths were already dark before the soot', "needing something doesn't make it happen, mutations are random", 'the dark ones survived and had more babies'] },
      {
        style: 'wordy',
        turns: [
          "The moths didn't turn dark because they needed to. There were already a few dark moths in the population because of random mutations. When the trees got covered in soot, birds could see the light moths easily and ate them, so the dark moths survived and had more babies. Over lots of generations most of the moths ended up dark.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like a bag of mixed candies where someone keeps eating the red ones. Pretty soon most of what's left is blue.",
          'The dark moths were already in the mix, and birds kept eating the light ones off the dark trees.',
          "The moths didn't choose it, the variety came from random mutations.",
          'So the dark ones lived longer and had more babies, and the babies were dark too.',
        ],
      },
      {
        style: 'typo',
        turns: [
          'the dark moths were allready there befor the soot came',
          'you cant get a trait just by needing it, mutations happen randomly',
          'the dark ones survived and reproduced more so there were more dark moths each generation',
        ],
      },
    ],
    bad: ['the moths turned dark because they needed to hide from the birds', 'they had to adapt to the soot so they changed their color'],
    off: 'idk',
  },

  'bio.mc.individuals-evolve': {
    good: [
      { style: 'terse', turns: ["a beetle can't change its color, it's stuck with what it's born with", "it's the population that changes over generations", 'the brown ones have more babies so there are more brown ones next time'] },
      {
        style: 'wordy',
        turns: [
          'No single beetle changes colour during its life, it keeps the colour it was born with. What changes is the mix of the whole population. The brown beetles on brown bark get eaten less, so they survive and have more offspring, and those babies are brown too. After many generations, a much bigger percentage of the beetles are brown.',
        ],
      },
      {
        style: 'analogy',
        turns: [
          'It\'s like a class photo every year. Nobody in the photo changes their eye colour, but the class can have more brown-eyed kids next year.',
          'With beetles, the brown ones survive better on the bark and have more babies.',
          'So the proportion of brown beetles goes up each generation, even though each beetle stays the same colour its whole life.',
        ],
      },
      {
        style: 'typo',
        turns: ['beetles dont change color during there life', 'the brown ones survive and have more babys', 'so over generations the population has more brown ones'],
      },
    ],
    bad: ['each beetle slowly turns brown to match the bark', 'the beetles change their color during their life so they can blend in'],
    off: 'uhh i forgot',
  },

  'bio.mc.acquired-inherited': {
    good: [
      { style: 'terse', turns: ['only genes get passed down', "stretching your neck doesn't change your genes", 'giraffes born with longer necks got more food and had more babies'] },
      {
        style: 'wordy',
        turns: [
          "Parents only pass on what's in their DNA, through the egg and sperm. Stretching your neck or building muscles changes your body, but it doesn't change your genes, so your kids don't get it. Long necks became common because some giraffes were just born with slightly longer necks, they could reach more leaves, survived better and had more calves.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like a recipe for a cake. If you put frosting on your cake, the recipe card doesn't change.",
          'Your body is the cake and your DNA is the recipe, and babies only get the recipe.',
          "So a giraffe that stretches doesn't pass that on. The ones that happened to be born with longer necks ate more and had more babies.",
        ],
      },
      {
        style: 'typo',
        turns: ['only stuff in your genes gets past down to your kids', 'if a giraffe streches its neck that dosent change its DNA', 'the giraffes born with longer necks survived and had more babies'],
      },
    ],
    bad: ['giraffes stretched their necks to reach leaves and their babies were born with longer necks', 'if you work out a lot your kids will be born with bigger muscles'],
    off: 'why is the sky blue',
  },

  'bio.mc.mutation-on-demand': {
    good: [
      { style: 'terse', turns: ['some bacteria were already resistant before the antibiotic', "the antibiotic just kills the ones that aren't resistant", 'the survivors multiply so soon most are resistant'] },
      {
        style: 'wordy',
        turns: [
          "The antibiotic doesn't cause the mutation. Mutations happen randomly all the time, so a few bacteria already had resistance before anyone used the drug. When you take the antibiotic it kills all the normal bacteria, and only the resistant ones survive. Then they reproduce really fast and the whole infection ends up resistant.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like a filter. If you pour sand through a net only the big rocks stay behind, the net didn't make the rocks.",
          'The antibiotic is the net, it wipes out the weak bacteria and leaves the resistant ones that were already there.',
          'Those leftover ones keep dividing until basically all of them are resistant.',
        ],
      },
      {
        style: 'typo',
        turns: ['the mutations happen by acident, some bacteria allready had them', 'the antibiotic kills the non resistant ones', 'the resistant ones survive and multiply'],
      },
    ],
    bad: ['the bacteria mutated because of the antibiotic so they could survive', 'when the bacteria are exposed to the medicine they change to become resistant'],
    off: 'lol',
  },

  'bio.mc.all-random': {
    good: [
      { style: 'terse', turns: ["mutations are random but selection isn't", 'animals with helpful traits are more likely to survive', 'over many generations it adds up'] },
      {
        style: 'wordy',
        turns: [
          "Evolution isn't just luck. The mutations that create new traits happen by chance, but which animals survive is not random at all, it depends on whether their traits fit the environment. A camouflaged moth has better odds of not getting eaten, so it's more likely to survive and have babies. Over thousands of generations those small advantages add up, which is why you get the same kind of result again and again.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "It's like a loaded dice. Each roll is random, but over lots of rolls the sixes win more often.",
          'Animals with useful traits have a better chance of surviving and reproducing, so the odds are tilted.',
          "Over many generations that small edge adds up, so evolution isn't just chance.",
        ],
      },
      {
        style: 'typo',
        turns: ['the mutations are random but natural selection isnt random', 'the animals with usefull traits survive and reproduce more', 'after many generations the good traits add up, its predictable'],
      },
    ],
    bad: ["evolution is totally random, it's just luck which animals survive", "it doesn't matter what traits they have, who survives is pure chance"],
    off: 'idk lol',
  },

  'bio.mc.fittest-strongest': {
    good: [
      { style: 'terse', turns: ['fittest means having the most babies', 'being strong only matters if it helps you survive', 'it depends on the environment'] },
      {
        style: 'wordy',
        turns: [
          "In biology 'fit' doesn't mean strong or fast, it means how good you are at surviving long enough to have offspring. A big strong animal that never reproduces has a fitness of zero. Sometimes being small or camouflaged is what helps, like a tiny brown moth that birds can't see. And what counts as fit depends on the environment, so a trait that's great in one place could be bad in another.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          "Fit is like fitting a puzzle piece, it's about fitting where you live, not muscles.",
          "A white rabbit fits in the snow but in a forest it sticks out, so it's all about the environment.",
          'And fittest really means the one that leaves the most babies behind.',
          "A strong lion that never has cubs isn't fit at all.",
        ],
      },
      {
        style: 'typo',
        turns: ['fitness means how many offspring you leave, not how strong you are', 'strenght only helps if it helps you survive and reproduce', 'and it depends on the enviroment'],
      },
    ],
    bad: ['survival of the fittest means the strongest animals win', "the biggest and fastest animals always survive, that's what fittest means"],
    off: "what's your name",
  },

  'bio.mc.progress-ladder': {
    good: [
      { style: 'terse', turns: ['we share a common ancestor with chimps', 'evolution branches like a tree', 'no animal is more evolved than another'] },
      {
        style: 'wordy',
        turns: [
          "Humans didn't come from chimpanzees. Way back there was an ancestor species, and its family split into two lines, one that led to us and one that led to chimps. Since then both lines have kept evolving for exactly the same amount of time. So chimps aren't a step behind us, they're just adapted to their own life, and no species is more evolved than any other.",
        ],
      },
      {
        style: 'analogy',
        turns: [
          'Chimps are more like our cousins than our grandparents.',
          "Think of a family tree: it branches out, it isn't a ladder with humans at the top.",
          "Bacteria have been evolving just as long as we have, so they're just as evolved.",
        ],
      },
      {
        style: 'typo',
        turns: ['humans and chimps have a comon ancestor', 'evolution is like a tree with branchs, not a ladder', 'chimps have been evolving for the same amount of time, so were not more evolved'],
      },
    ],
    bad: ["humans evolved from chimpanzees, they're the step before us", "we're the most evolved species, evolution is a ladder up to humans"],
    off: 'can we do something else',
  },
};

/* ================================================================ harness */

const ALL: { domain: Domain; m: Misconception }[] = DOMAINS.flatMap((domain) => domain.misconceptions.map((m) => ({ domain, m })));

interface Transcript {
  history: SproutTurn[];
  results: SproutResult[];
}

/** Drive a conversation through the public API exactly like the TeachSprout UI does. */
async function converse(domain: Domain, m: Misconception, turns: string[], stopWhenUnderstood = true): Promise<Transcript> {
  const ctx = { domain, misconception: m };
  const history: SproutTurn[] = [{ role: 'sprout', text: sproutOpening(ctx) }];
  const results: SproutResult[] = [];
  for (const text of turns) {
    const r = await sproutReply(ctx, history, text);
    history.push({ role: 'learner', text }, { role: 'sprout', text: r.reply });
    results.push(r);
    if (stopWhenUnderstood && r.understood) break;
  }
  return { history, results };
}

function describeRun(m: Misconception, turns: string[], t: Transcript): string {
  const lines = t.results.map((r, i) => {
    const flag = r.misconceptionDetected ? ' FLAGGED' : '';
    return `  L${i + 1}: ${turns[i]}\n      → covered [${r.coveredKeyIdeas.join(', ')}]${flag}${r.understood ? ' UNDERSTOOD' : ''}\n      Sprout: ${r.reply}`;
  });
  const missing = m.keyIdeas.filter((k) => !t.results.some((r) => r.coveredKeyIdeas.includes(k.id))).map((k) => `${k.id} (${k.statement})`);
  return `${m.id}\n${lines.join('\n')}\n  missing: ${missing.join(' | ') || '—'}`;
}

/** Sentences as a reader counts them: quoted text and a "…" pause before a lower-case word don't end one. */
function sentenceCount(s: string): number {
  const unquoted = s.replace(/“[^”]*”/g, 'Q').replace(/‘[^’]*’/g, 'Q').replace(/"[^"]*"/g, 'Q');
  return (unquoted.match(/[.!?…]+(?=\s+[^a-z\s]|\s*$)/g) ?? []).length;
}

/** Template / typography glitches a reader would notice. Returns a list of problems. */
function glitches(reply: string): string[] {
  const out: string[] = [];
  if (/\b(undefined|null|NaN|\[object)\b/.test(reply)) out.push('template value leaked');
  if (/[{}]/.test(reply)) out.push('unfilled placeholder');
  if (/(?<![.…])\.\.(?!\.)|[,;:]{2}|[,;:]\s*[.!?]|[!?]\s*\.|\.\s*[,;!?]|,\s*,/.test(reply)) out.push('doubled punctuation');
  if (/\s[,.;:!?](?!\d)/.test(reply.replace(/\s…/g, '…'))) out.push('space before punctuation');
  if (/ - /.test(reply)) out.push('hyphen used as a dash');
  if ((reply.match(/“/g) ?? []).length !== (reply.match(/”/g) ?? []).length) out.push('unbalanced curly quotes');
  if ((reply.match(/"/g) ?? []).length % 2) out.push('unbalanced straight quotes');
  const first = reply.replace(/^[^\p{L}\d]+/u, '');
  if (/^[a-z]/.test(first) && !/^(ab|a ?=|x)\b/.test(first)) out.push('lower-case start');
  if (/[.!?]\s+[a-z]/.test(reply.replace(/“[^”]*”/g, 'Q').replace(/\b(e\.g|i\.e|vs)\./g, ''))) out.push('lower-case sentence start');
  if (/\b(\w+) \1\b/i.test(reply.replace(/\b(\d+|ha|so|very|bye|no|hi|knock)\b \1\b/gi, ''))) out.push('doubled word');
  return out;
}

/* ================================================================== tests */

describe('teach-back content coverage table', () => {
  it('has a case for every one of the 24 misconceptions', () => {
    expect(ALL.length).toBe(24);
    expect(Object.keys(CASES).sort()).toEqual(ALL.map((x) => x.m.id).sort());
  });

  it('gives each misconception ≥4 good explanations (terse, wordy, analogy, typo), 2 bad, 1 off-topic', () => {
    for (const [id, c] of Object.entries(CASES)) {
      expect(c.good.length, id).toBeGreaterThanOrEqual(4);
      for (const style of ['terse', 'wordy', 'analogy', 'typo'] as const) expect(c.good.some((g) => g.style === style), `${id} ${style}`).toBe(true);
      for (const g of c.good) expect(g.turns.length, `${id} ${g.style}`).toBeLessThanOrEqual(4);
      expect(c.bad.length, id).toBeGreaterThanOrEqual(2);
      expect(c.off.trim().length, id).toBeGreaterThan(0);
    }
  });

  it('never copies a key-idea statement verbatim into a learner explanation', () => {
    for (const { m } of ALL) {
      const said = CASES[m.id].good.flatMap((g) => g.turns).join(' ').toLowerCase();
      for (const k of m.keyIdeas) expect(said.includes(k.statement.toLowerCase().replace(/\.$/, '')), `${m.id}.${k.id}`).toBe(false);
    }
  });
});

describe.each(ALL.map(({ domain, m }) => [m.id, domain, m] as const))('%s', (_id, domain, m) => {
  const c = CASES[m.id];

  it.each(c.good.map((g, i) => [`${g.style} #${i + 1}`, g.turns] as const))('GOOD %s reaches understood within its turns, never flagged', async (_label, turns) => {
    const t = await converse(domain, m, turns);
    const info = describeRun(m, turns, t);
    // SPROUT_TRANSCRIPTS=1 npx vitest run src/ai/teachback-content.test.ts — print every good conversation to read.
    if (process.env.SPROUT_TRANSCRIPTS) console.log(`${t.history.map((h) => `${h.role === 'sprout' ? 'S' : 'L'}: ${h.text}`).join('\n')}\n`);
    expect(t.results.some((r) => r.misconceptionDetected), `false alarm on a correct explanation:\n${info}`).toBe(false);
    expect(t.results[t.results.length - 1].understood, `not understood:\n${info}`).toBe(true);
    expect(t.results.length).toBeLessThanOrEqual(4);
    // Growth only ever goes up.
    t.results.forEach((r, i) => i && expect(r.growth, info).toBeGreaterThanOrEqual(t.results[i - 1].growth));
  });

  it.each(c.bad.map((b) => [b] as const))('BAD is detected and not understood: %s', async (bad) => {
    const t = await converse(domain, m, [bad]);
    const info = describeRun(m, [bad], t);
    expect(t.results[0].misconceptionDetected, `misconception not detected:\n${info}`).toBe(true);
    expect(t.results[0].understood, info).toBe(false);
  });

  it('repeating the misconception never reaches understood', async () => {
    const turns = [...c.bad, c.bad[0], c.bad[1]];
    const t = await converse(domain, m, turns, false);
    const info = describeRun(m, turns, t);
    expect(t.results.every((r) => r.misconceptionDetected && !r.understood), info).toBe(true);
    expect(new Set(t.history.filter((h) => h.role === 'sprout').map((h) => h.text)).size, `Sprout repeated itself:\n${info}`).toBe(turns.length + 1);
  });

  it('a relapse after partial teaching is caught, not celebrated', async () => {
    // Teach all but the last message of the longest good path, then voice the misconception.
    const good = c.good.reduce((a, b) => (b.turns.length > a.turns.length ? b : a));
    const turns = [...good.turns.slice(0, -1), c.bad[0]];
    const t = await converse(domain, m, turns, false);
    const last = t.results[t.results.length - 1];
    expect(last.misconceptionDetected, describeRun(m, turns, t)).toBe(true);
    expect(last.understood, describeRun(m, turns, t)).toBe(false);
  });

  it('finishing the idea while also voicing the misconception is not understood', async () => {
    const good = c.good.reduce((a, b) => (b.turns.length > a.turns.length ? b : a));
    const turns = [...good.turns.slice(0, -1), `${good.turns[good.turns.length - 1]} I still think ${c.bad[1]}`];
    const t = await converse(domain, m, turns, false);
    const last = t.results[t.results.length - 1];
    expect(last.misconceptionDetected, describeRun(m, turns, t)).toBe(true);
    expect(last.understood, describeRun(m, turns, t)).toBe(false);
  });

  it('off-topic / idk gets a kind scaffold, credits nothing, flags nothing', async () => {
    const t = await converse(domain, m, [c.off]);
    const r = t.results[0];
    const info = describeRun(m, [c.off], t);
    expect(r.misconceptionDetected, info).toBe(false);
    expect(r.coveredKeyIdeas, info).toEqual([]);
    expect(r.understood, info).toBe(false);
    expect(r.reply, info).toMatch(/\?/); // always hands the learner a question or hint to work with
    expect(r.reply, info).not.toMatch(/\b(wrong|stupid|dumb|silly|incorrect)\b/i);
  });

  it('every Sprout line reads naturally (no glitches, no repeats, 1–3 sentences)', async () => {
    const scripts = [
      ...c.good.map((g) => g.turns),
      [c.off, ...c.bad, 'hmm', 'idk', 'why?', 'no', 'ok'],
      ['hi', 'what do you mean', 'is it about the numbers?', 'you tell me', 'i give up', 'tell me the answer', 'bye'],
    ];
    const runs = await Promise.all(scripts.map((turns) => converse(domain, m, turns, false)));
    const problems: string[] = [];
    for (const run of runs) {
      const lines = run.history.filter((h) => h.role === 'sprout').map((h) => h.text);
      if (new Set(lines).size !== lines.length) problems.push(`repeated line in:\n    ${lines.join('\n    ')}`);
      for (const line of lines) {
        for (const g of glitches(line)) problems.push(`${g}: ${line}`);
        const n = sentenceCount(line);
        if (n < 1 || n > 3) problems.push(`${n} sentences: ${line}`);
        if (line.length > 320) problems.push(`${line.length} chars: ${line}`);
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });
});

describe('flag patterns stay quiet on every good explanation', () => {
  it('no good learner message (alone) is flagged as any misconception of its own', async () => {
    const alarms: string[] = [];
    for (const { domain, m } of ALL) {
      for (const g of CASES[m.id].good) {
        for (const text of g.turns) {
          const t = await converse(domain, m, [text]);
          if (t.results[0].misconceptionDetected) alarms.push(`${m.id}: ${text}`);
        }
      }
    }
    expect(alarms, alarms.join('\n')).toEqual([]);
  });
});
