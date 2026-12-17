/* =============================================================
   js/last-commit.js
   Shows when a project was last worked on, read from GitHub when the page opens.

       <a data-last-commit="ChristianRodriguez46/depth-ui"
          href="https://github.com/ChristianRodriguez46/depth-ui/commits/main">See on GitHub</a>

   The words in the link are the fallback. They stay if GitHub doesn't answer
   or JavaScript is off, so no old date is ever shown as the latest one.
   The answer is kept for this visit, because GitHub allows each visitor 60
   questions an hour. Only public repos work.
   ============================================================= */

(() => {
    'use strict';

    const show = (link, iso) => {
        const time = document.createElement('time');
        time.dateTime = iso;
        time.textContent = new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        link.replaceChildren(time);
    };

    const ask = async (repo) => {
        const answer = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=1`, { signal: AbortSignal.timeout(6000) });
        if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
        const [latest] = await answer.json();
        return latest.commit.committer.date;
    };

    document.querySelectorAll('[data-last-commit]').forEach(async (link) => {
        const repo = link.dataset.lastCommit;
        const key = `last-commit:${repo}`;
        try {
            let iso = sessionStorage.getItem(key);
            if (!iso) {
                iso = await ask(repo);
                sessionStorage.setItem(key, iso);
            }
            show(link, iso);
        } catch { /* the fallback words stay */ }
    });
})();
