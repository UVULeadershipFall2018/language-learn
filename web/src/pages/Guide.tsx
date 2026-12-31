import { Link } from 'react-router-dom';

/** Static parent-facing guide: what each activity does and how progression works. */
export default function Guide() {
  return (
    <div className="page parent guide">
      <header className="topbar">
        <Link to="/parent" className="back" aria-label="Back">⬅️</Link>
        <h1>How it works</h1>
        <div className="topbar-right" />
      </header>

      <section className="card">
        <h2>The basics</h2>
        <p>
          Everything the girls see is in Portuguese. Every screen has a 🔊, button that reads the instruction aloud, so
          they don't need to read it themselves. The <strong>ABC / abc</strong> button in the top corner switches between
          uppercase and lowercase. Uppercase is the default, because Brazilian schools teach <em>letra bastão</em> first.
        </p>
        <p>
          Every noun appears with its article, color-coded: <strong>blue = masculine (<span className="article masc">O / UM</span>)</strong> and{' '}
          <strong>red = feminine (<span className="article fem">A / UMA</span>)</strong>.
        </p>
      </section>

      <section className="card">
        <h2>1. 🔤 Letras e Sons (Letters &amp; Sounds)</h2>
        <p><strong>Goal:</strong> know each letter's name and the sounds it makes.</p>
        <ul>
          <li>Tap a letter to see it big in uppercase and lowercase, with a picture word: <strong>B → A BOLA ⚽</strong>.</li>
          <li>
            The voice says the letter's name, then its sounds as syllables, then the word: <em>"bê… ba, be, bi, bo, bu… a
            bola."</em> Each syllable can also be tapped on its own.
          </li>
          <li>
            Special letters are explained: <strong>H</strong> is silent, and <strong>K, W, Y</strong> only appear in words
            from other languages.
          </li>
          <li>The <strong>Vogais</strong> button shows only A E I O U, a good place to start with the 5-year-old.</li>
        </ul>
      </section>

      <section className="card">
        <h2>2. ✏️ Escrever (Writing / Tracing)</h2>
        <p><strong>Goal:</strong> form letters correctly.</p>
        <ul>
          <li>A large faint letter appears. They trace over it with a finger or an Apple Pencil, then tap <strong>✅ Pronto</strong>.</li>
          <li>
            They earn <strong>1–3 stars</strong> for staying on the letter and covering all of it. <strong>🧽 Limpar</strong>{' '}
            erases so they can try again.
          </li>
          <li>Arrows move through A–Z. Switch to <strong>abc</strong> for lowercase once uppercase is solid.</li>
        </ul>
      </section>

      <section className="card">
        <h2>3. 🧩 Sílabas (Syllables) — 5 levels</h2>
        <p><strong>Goal:</strong> recognize syllable families, the core of how Brazilian children learn to read.</p>
        <ul>
          <li>
            Choose a family, such as <strong>Vogais</strong> or <strong>B: BA BE BI BO BU</strong>, then tap each syllable to
            hear it. From level 2, each syllable also shows an example word with the syllable highlighted, e.g.{' '}
            <strong>BRA → BRASIL, BRE → CABRESTO, BRI → BRISA, BRO → OMBRO, BRU → BRUXA</strong>.
          </li>
          <li>
            <strong>▶️ Jogar</strong> starts a listening game: the voice says a syllable and they pick it from 3 choices.
            There are 5 rounds, and a star is earned only for getting it on the first try.
          </li>
        </ul>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Level</th>
                <th>Families</th>
                <th>Game choices</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>1</td><td>Simple: vowels, BA BE BI BO BU … ZA ZE ZI ZO ZU</td><td>3 from the same family</td></tr>
              <tr><td>2</td><td>With R: BR, CR, DR, FR, GR, PR, TR</td><td>Includes a sound-alike trap: hear BRA, choose BRA / BA / BRE</td></tr>
              <tr><td>3</td><td>With L: BL, CL, FL, GL, PL</td><td>Traps such as BLA vs BA vs BRA</td></tr>
              <tr><td>4</td><td>CH, LH, NH</td><td>Traps such as CHA vs CA, LHA vs LA</td></tr>
              <tr><td>5</td><td>Desafio: every family from levels 2–4 mixed</td><td>Sound-alike traps</td></tr>
            </tbody>
          </table>
        </div>
        <ul>
          <li>
            <strong>Moving up:</strong> <strong>15 first-try correct answers</strong> at the current level unlocks the next
            one, with a 🎉 celebration. Earlier levels stay open for practice ("Treino").
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>4. 📖 Palavras (Words)</h2>
        <p><strong>Goal:</strong> build words from syllables.</p>
        <ul>
          <li>
            They see a picture and hear the word (<em>"a bola"</em>), then tap syllable tiles in order: <strong>BO + LA</strong>.
          </li>
          <li>There are 2 extra "wrong" syllables. A wrong tap shakes and isn't placed.</li>
          <li>Two-syllable words come first (BOLA, GATO), then three (MACACO, BONECA).</li>
        </ul>
      </section>

      <section className="card">
        <h2>5. 🔡 Soletrar (Spelling)</h2>
        <p><strong>Goal:</strong> sound out a word and spell it letter by letter.</p>
        <ul>
          <li>They see a picture, hear the word, and tap letters in order. The letter boxes are grouped by syllable.</li>
          <li>Each finished syllable is read aloud (<em>"bo…"</em>), which models sounding out.</li>
          <li><strong>🐢 Devagar</strong> reads the word slowly, syllable by syllable.</li>
          <li>There are 3 extra letters that don't belong in the word.</li>
        </ul>
      </section>

      <section className="card">
        <h2>6. 💬 Frases (Sentences) — 5 levels</h2>
        <p><strong>Goal:</strong> read simple sentences and understand word order.</p>
        <ul>
          <li>
            <strong>👀 Ver primeiro</strong> (levels 1–2 only): read the sentence first, tapping any word to hear it, then
            rebuild it.
          </li>
          <li>
            <strong>🧩 Direto:</strong> go straight to the scrambled puzzle. The picture and the 🔊, sentence button are the
            hints.
          </li>
          <li>Adjectives match the noun's gender (<strong>A LUA É BONITA / O BOLO É GOSTOSO</strong>), so this also practices gender.</li>
        </ul>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Level</th>
                <th>Sentence length</th>
                <th>Read first?</th>
                <th>Wrong words mixed in</th>
                <th>Example</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>1</td><td>2–3 words</td><td>Optional</td><td>None</td><td>O SAPO PULA.</td></tr>
              <tr><td>2</td><td>4 words</td><td>Optional</td><td>1</td><td>A LUA É BONITA.</td></tr>
              <tr><td>3</td><td>5 words</td><td>No, starts scrambled</td><td>1</td><td>O PATO NADA NO LAGO.</td></tr>
              <tr><td>4</td><td>6 words</td><td>No</td><td>2</td><td>A MENINA BRINCA COM A BONECA.</td></tr>
              <tr><td>5</td><td>7–8 words</td><td>No</td><td>3</td><td>EU TENHO UM CACHORRO E UMA GATA.</td></tr>
            </tbody>
          </table>
        </div>
        <ul>
          <li>
            <strong>Wrong words are mostly gender traps.</strong> If the sentence uses <strong>A</strong> or{' '}
            <strong>BONITA</strong>, the tiles also include <strong>O</strong> or <strong>BONITO</strong>.
          </li>
          <li>
            <strong>Moving up:</strong> <strong>5 sentences built with no mistakes</strong> at the current level unlocks the
            next one, with a 🎉 celebration. Dots show progress (●●●○○).
          </li>
          <li>
            They can replay earlier levels for practice ("Treino"), but only the highest level counts toward moving up.
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>7. 🅾️🅰️ O ou A? (Gender quiz)</h2>
        <p><strong>Goal:</strong> learn the gender of each noun, calmly with no timer.</p>
        <ul>
          <li>
            A picture and a word appear with a blank (<em>__ GATO</em>), and they choose the right word for the blank. The
            buttons at the top switch the pair: <strong>O / A</strong>, <strong>UM / UMA</strong>,{' '}
            <strong>MEU / MINHA</strong>, <strong>SEU / SUA</strong> or <strong>NOSSO / NOSSA</strong>.
          </li>
          <li>
            Each game has 8 words, always including some <strong>tricky exceptions</strong>: A MOTO, O MAPA, A MÃO, O SOFÁ, A
            FLOR. After a tricky one the app shows <em>"⚠️ MOTO termina com O, mas é A MOTO!"</em>
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>8. ☔ Chuva de Palavras (Word Rain) — 5 levels</h2>
        <p><strong>Goal:</strong> the same gender skill as an action game, with speed and fun.</p>
        <ul>
          <li>
            A word (with a picture on the early levels) falls from the sky. They tap <strong>O</strong> or <strong>A</strong>{' '}
            before it hits the grass. On levels 1–2 they can pick the pair to practise (O/A, UM/UMA, MEU/MINHA, SEU/SUA,
            NOSSO/NOSSA). On a laptop, the ← → arrow keys also work.
          </li>
          <li>
            A right answer earns ⭐ and the word falls a little faster next time. A wrong answer or a word that lands costs a
            ❤️, and the voice says the correct answer. After 3 lost hearts the game ends, and the app keeps each girl's best
            score.
          </li>
          <li>
            <strong>🔊 Falar a palavra:</strong> turn this on for your non-reader. Each word is spoken as it falls, without
            the article so it doesn't give the answer away, and tapping the word repeats it.
          </li>
        </ul>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Level</th>
                <th>What's new</th>
                <th>Speed (seconds per word, start → fastest)</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>1</td><td>Easy words only: the ending tells the gender (O GATO, A VACA)</td><td>9s → 5s</td></tr>
              <tr><td>2</td><td>Tricky words added (A MOTO, O MAPA, A FLOR)</td><td>8s → 4s</td></tr>
              <tr><td>3</td><td>O/A and UM/UMA mixed: each word asks one or the other</td><td>7s → 3.5s</td></tr>
              <tr><td>4</td><td>No picture, so they must read the word; MEU/MINHA, SEU/SUA and NOSSO/NOSSA join the mix</td><td>6.5s → 3s</td></tr>
              <tr><td>5</td><td>Everything combined at top speed</td><td>5.5s → 2.2s</td></tr>
            </tbody>
          </table>
        </div>
        <ul>
          <li>
            <strong>Moving up:</strong> <strong>15 correct answers</strong> at the current level unlocks the next one, and they
            can be spread over several games. A 🎉 banner appears in the game, and the end screen offers "▶️ Jogar Nível N".
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>⚙️ Parent area (gear icon, needs the PIN)</h2>
        <ul>
          <li><strong>Children:</strong> add, rename or delete each girl and choose her avatar.</li>
          <li>
            <strong>Progress:</strong> tap "Progress" next to a child to see:
            <ul>
              <li>Attempts and correct answers per activity.</li>
              <li><strong>Needs practice:</strong> the letters, syllables and words she gets wrong most often.</li>
              <li>Recent activity with timestamps.</li>
              <li>
                <strong>Levels:</strong> her current Frases and Chuva level, progress toward the next one, and results at each
                level. The <strong>− / +</strong> buttons move a level down or up if it's too hard or too easy.
              </li>
            </ul>
          </li>
          <li>
            <strong>💰 Money:</strong> each child has her own money tracker. Tap <strong>💰 Money</strong> next to her name,
            pick an item from the <strong>money list</strong> (e.g. "Make bed +$1.00", "Ice cream −$3.00") and tap{' '}
            <strong>Record</strong>, or choose <strong>Other…</strong> to type an amount and note, then{' '}
            <strong>＋ Add</strong> or <strong>− Deduct</strong>. Manage the list in the <strong>💰 Money list</strong>{' '}
            section (add, edit, reorder with ▲▼, delete); changing it never alters past entries. To record money for an
            earlier day, change the <strong>Date</strong> first (it stays on that day until you tap ↺ Today). Balances
            can go below zero. Each girl can tap the 💰 total on her home screen to see her own list of entries
            (“Meu dinheiro”) — read-only, she can't change anything. The history shows every entry with its date; 🗑️ removes a mistake. Her total
            appears under her picture on the start screen and on her home screen. Only a parent (with the PIN) can change it.
          </li>
          <li>
            <strong>📱 Phones &amp; voice:</strong> record money by talking to your phone. In{' '}
            <strong>Phones &amp; voice</strong>, tap <em>Connect a phone</em>, then follow the iPhone (Siri Shortcut) or
            Android (HTTP Shortcuts app) steps shown — the key appears only once. Then say things like “Sofia made her
            bed”, “Luiza minus 3 dollars ice cream”, “both girls read a book”, “how much does Sofia have?” or “undo” (last
            10 minutes). Each phone's key can only record or check money, and <em>Revoke</em> disconnects it.
          </li>
          <li>
            <strong>Voice:</strong> preview with ▶️ and pick from Camila, Carolina, Leo, Vitória, Thiago, or the device's own
            voice. The choice applies on every device.
          </li>
          <li><strong>🔒 Lock</strong> returns to the kids' screen. The parent area also locks itself after 15 minutes.</li>
        </ul>
      </section>

      <section className="card">
        <h2>Suggested path</h2>
        <h3>5-year-old (not reading yet)</h3>
        <ol>
          <li><strong>Letras e Sons</strong> with <em>Vogais</em>, then the full alphabet.</li>
          <li><strong>Escrever</strong> in uppercase.</li>
          <li><strong>Sílabas</strong>: vowels first, then B, C, D…</li>
          <li><strong>Chuva de Palavras</strong> Level 1 with <strong>🔊 Falar a palavra</strong> on, plus <strong>O ou A?</strong></li>
          <li><strong>Palavras</strong> when she's ready.</li>
        </ol>
        <h3>8-year-old</h3>
        <ol>
          <li><strong>Soletrar</strong> and <strong>Palavras</strong> to build spelling.</li>
          <li><strong>Frases</strong> from Level 1, aiming for Level 5.</li>
          <li><strong>Chuva de Palavras</strong> to drill gender until it's automatic.</li>
          <li><strong>Escrever</strong> in lowercase.</li>
        </ol>
        <p>
          <strong>Tip:</strong> check <strong>Needs practice</strong> in the parent area each week. Words like MOTO or MAPA
          that keep showing up there are good to practice together away from the screen.
        </p>
      </section>
    </div>
  );
}
