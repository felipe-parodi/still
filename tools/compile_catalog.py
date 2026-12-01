#!/usr/bin/env python3
"""Compile the curated candidate files into data/catalog.json.

Normalizes speakers, enriches with concise grounded bios, constructs curated
collections, deduplicates by ID / videoId / audioUrl, and enforces balanced
ordering so every duration bucket shines.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

SPEAKER_META = {
    "sam-harris": {
        "name": "Sam Harris",
        "tradition": "Secular / Non-Dual",
        "bio": "Neuroscientist, philosopher, and creator of Waking Up. Direct, clear-eyed mindfulness and Dzogchen-inspired pointing-out instructions.",
        "order": 1,
    },
    "alan-watts": {
        "name": "Alan Watts",
        "tradition": "Zen / Taoism",
        "bio": "Philosopher and interpreter of Zen, Taoism, and Vedanta. Playful, luminous talks and guided listening sessions — existence as something to marvel at and play with.",
        "order": 2,
    },
    "anthony-de-mello": {
        "name": "Anthony de Mello",
        "tradition": "Jesuit / Non-Dual Humor",
        "bio": "Mischievous, irreverent, psychologically sharp. Pokes fun at ego and social conditioning with warmth and laughter.",
        "order": 3,
    },
    "rob-burbea": {
        "name": "Rob Burbea",
        "tradition": "Insight / Imaginal",
        "bio": "Deeply respected Insight teacher (Seeing That Frees). Subtle, intellectually rich guidance on energy body, emptiness, soulmaking, and metta.",
        "order": 4,
    },
    "thomas-metzinger": {
        "name": "Thomas Metzinger",
        "tradition": "Philosophy of Mind",
        "bio": "Philosopher of consciousness (Being No One, The Elephant and the Blind). Rigorous inquiry into pure awareness, the ego tunnel, and self-models.",
        "order": 5,
    },
    "james-low": {
        "name": "James Low",
        "tradition": "Dzogchen / Playful Awareness",
        "bio": "Psychotherapist and Dzogchen teacher. Dry British humor, effortless presence, and letting the mind play.",
        "order": 6,
    },
    "john-vervaeke": {
        "name": "John Vervaeke",
        "tradition": "Cognitive Science / Wisdom",
        "bio": "Cognitive scientist (Awakening from the Meaning Crisis). Connects relevance realization, ecology of practices, and embodied meditation.",
        "order": 7,
    },
    "ram-dass": {
        "name": "Ram Dass",
        "tradition": "Bhakti / Cosmic Humor",
        "bio": "Former Harvard psychologist (Be Here Now). Warm, funny, self-deprecating reminders of loving awareness and life as a cosmic joke.",
        "order": 8,
    },
    "terence-mckenna": {
        "name": "Terence McKenna",
        "tradition": "Wonder / Consciousness",
        "bio": "Eloquent, eccentric explorer of novelty, imagination, language, and the glorious strangeness of reality.",
        "order": 9,
    },
    "ajahn-brahm": {
        "name": "Ajahn Brahm",
        "tradition": "Thai Forest / Playful Zen",
        "bio": "Cambridge-trained physicist turned Buddhist monk. Tells ridiculous stories and actively discourages taking spirituality too seriously.",
        "order": 10,
    },
    "richard-feynman": {
        "name": "Richard Feynman",
        "tradition": "Scientific Wonder",
        "bio": "Nobel physicist celebrating curiosity, uncertainty, and the deeper beauty of knowing how a flower works.",
        "order": 11,
    },
    "robert-anton-wilson": {
        "name": "Robert Anton Wilson",
        "tradition": "Epistemological Play",
        "bio": "Philosopher of 'Maybe Logic' and reality tunnels — playful skepticism toward dogma and certainty.",
        "order": 12,
    },
    "joseph-campbell": {
        "name": "Joseph Campbell",
        "tradition": "Mythology / Wonder",
        "bio": "Mythologist (The Power of Myth) on symbolism, wonder, and feeling the rapture of being alive.",
        "order": 13,
    },
    "tara-brach": {
        "name": "Tara Brach",
        "tradition": "Insight / Mindfulness",
        "bio": "Clinical psychologist and Insight Meditation teacher known for RAIN and radical acceptance.",
        "order": 14,
    },
    "joseph-goldstein": {
        "name": "Joseph Goldstein",
        "tradition": "Vipassana / Insight",
        "bio": "Co-founder of Insight Meditation Society. Precision Vipassana and calm, analytical mindfulness instructions.",
        "order": 15,
    },
    "andrew-huberman": {
        "name": "Andrew Huberman",
        "tradition": "Neuroscience / NSDR",
        "bio": "Stanford neuroscientist sharing Non-Sleep Deep Rest (NSDR) protocols for autonomic reset, focus recovery, and sleep.",
        "order": 16,
    },
    "loch-kelly": {
        "name": "Loch Kelly",
        "tradition": "Effortless Mindfulness / Non-Dual",
        "bio": "Meditation teacher and psychotherapist specializing in brief 'glimpse' practices that shift directly into awake awareness.",
        "order": 17,
    },
    "douglas-hofstadter": {
        "name": "Douglas Hofstadter",
        "tradition": "Cognitive Science / Strange Loops",
        "bio": "Cognitive scientist (Gödel, Escher, Bach; I Am a Strange Loop) on self-reference, consciousness, and analogy.",
        "order": 18,
    },
    "jorge-luis-borges": {
        "language": "es",
        "name": "Jorge Luis Borges",
        "tradition": "Literature / Infinity",
        "bio": "Master of labyrinths, mirrors, time, dreams, and quiet philosophical awe.",
        "order": 19,
    },
    "zhuangzi": {
        "name": "Zhuangzi",
        "tradition": "Playful Taoism",
        "bio": "Ancient master of paradox, butterfly dreams, useless trees, and the futility of excessive seriousness.",
        "order": 20,
    },
    "duncan-trussell": {
        "name": "Duncan Trussell",
        "tradition": "Contemplative Comedy",
        "bio": "Comedian and creator of The Midnight Gospel blending absurdity, meditation, and existential warmth.",
        "order": 21,
    },
    "jon-kabat-zinn": {
        "name": "Jon Kabat-Zinn",
        "tradition": "Secular MBSR",
        "bio": "Founder of Mindfulness-Based Stress Reduction (MBSR). Grounded, clinical-grade body scans and breath awareness.",
        "order": 22,
    },
    "jack-kornfield": {
        "name": "Jack Kornfield",
        "tradition": "Vipassana / Compassion",
        "bio": "Co-founder of Spirit Rock and IMS. Story-rich Insight meditation, loving-kindness, and embodied presence.",
        "order": 23,
    },
    "thich-nhat-hanh": {
        "name": "Thich Nhat Hanh",
        "tradition": "Engaged Zen / Plum Village",
        "bio": "Zen master and founder of Plum Village. Simple, poetic guidance on breathing, walking, and resting in the present moment.",
        "order": 24,
    },
    "diana-winston": {
        "name": "Diana Winston",
        "tradition": "Secular Mindfulness / UCLA",
        "bio": "Director of Mindfulness Education at UCLA MARC. Crisp, research-backed 3 to 19 minute sits.",
        "order": 25,
    },
    "gil-fronsdal": {
        "name": "Gil Fronsdal",
        "tradition": "Insight / AudioDharma",
        "bio": "Guiding teacher of Insight Meditation Center. Unpretentious, crystal-clear Vipassana and breath guidance.",
        "order": 26,
    },
    "sharon-salzberg": {
        "name": "Sharon Salzberg",
        "tradition": "Metta / Insight",
        "bio": "Co-founder of IMS and foremost teacher of loving-kindness (metta) and concentration practice.",
        "order": 27,
    },
    "rupert-spira": {
        "name": "Rupert Spira",
        "tradition": "Advaita / Direct Path",
        "bio": "Non-dual teacher offering calm, lucid self-inquiry into the nature of awareness itself.",
        "order": 28,
    },
    "adyashanti": {
        "name": "Adyashanti",
        "tradition": "Zen / Non-Dual",
        "bio": "Zen-rooted non-dual teacher known for unhurried, direct silent awareness sessions.",
        "order": 29,
    },
    "shinzen-young": {
        "name": "Shinzen Young",
        "tradition": "Unified Mindfulness",
        "bio": "Neuroscience collaborator and creator of See Hear Feel and Do Nothing meditation.",
        "order": 30,
    },
    "henry-shukman": {
        "name": "Henry Shukman",
        "tradition": "Zen / Original Love",
        "bio": "Zen master (Mountain Cloud Zen Center, Waking Up contributor). Accessible koan and open-awareness guidance.",
        "order": 31,
    },
    "thanissaro-bhikkhu": {
        "name": "Thanissaro Bhikkhu",
        "tradition": "Thai Forest / Dhammatalks",
        "bio": "Abbot of Metta Forest Monastery. Sharp, concentrated breath meditation and concise 3–5 minute dharma talks.",
        "order": 32,
    },
    "kelly-boys": {
        "name": "Kelly Boys",
        "tradition": "NSDR / Yoga Nidra",
        "bio": "Waking Up contributor and mindfulness teacher specializing in NSDR and restorative awareness.",
        "order": 33,
    },
    "mingyur-rinpoche": {
        "name": "Yongey Mingyur Rinpoche",
        "tradition": "Tibetan / Open Awareness",
        "bio": "Tibetan meditation master who collaborated with neuroscientists at UW-Madison. Lighthearted, precise awareness training.",
        "order": 34,
    },
    "pema-chodron": {
        "name": "Pema Chödrön",
        "tradition": "Tibetan / Shambhala",
        "bio": "Teacher of Tonglen, compassion, and staying grounded in uncertainty.",
        "order": 35,
    },
    "jiddu-krishnamurti": {
        "name": "Jiddu Krishnamurti",
        "tradition": "Inquiry / Philosophy",
        "bio": "Philosopher of choiceless awareness, radical observation, and freedom from psychological conditioning.",
        "order": 36,
    },
    "eckhart-tolle": {
        "name": "Eckhart Tolle",
        "tradition": "Presence / Stillness",
        "bio": "Author of The Power of Now. Slow, spacious pointers into silence and inner-body awareness.",
        "order": 37,
    },
    "mooji": {
        "name": "Mooji",
        "tradition": "Advaita / Self-Inquiry",
        "bio": "Direct self-inquiry invitations in the lineage of Ramana Maharshi and Papaji.",
        "order": 38,
    },
    "dan-harris": {
        "name": "Dan Harris",
        "tradition": "Secular / Ten Percent Happier",
        "bio": "Journalist and meditation skeptic-turned-advocate sharing practical, zero-fluff resets.",
        "order": 39,
    },
    "naval-ravikant": {
        "name": "Naval Ravikant",
        "tradition": "Secular / Choiceless Awareness",
        "bio": "Entrepreneur and thinker distilling 'the art of doing nothing' and observing thoughts without judgment.",
        "order": 40,
    },
    "andrea-fella": {
        "name": "Andrea Fella",
        "tradition": "Insight / AudioDharma",
        "bio": "Insight Meditation Center teacher known for receptive awareness and steady, unhurried breath guidance.",
        "order": 41,
    },
    "ajahn-sucitto": {
        "name": "Ajahn Sucitto",
        "tradition": "Thai Forest / Theravada",
        "bio": "Senior monk in the Ajahn Chah lineage. Embodied grounding, breathing, and steady presence.",
        "order": 42,
    },
    "guy-armstrong": {
        "name": "Guy Armstrong",
        "tradition": "Vipassana / Insight",
        "bio": "Longtime Insight Meditation teacher focusing on emptiness, equanimity, and clear seeing.",
        "order": 43,
    },
    "michael-taft": {
        "name": "Michael Taft",
        "tradition": "Secular / Non-Dual",
        "bio": "Author and host of Deconstructing Yourself. Neuro-informed non-dual and awareness meditations.",
        "order": 44,
    },
    "plum-village": {
        "name": "Plum Village",
        "tradition": "Engaged Zen",
        "bio": "Monastic community founded by Thich Nhat Hanh offering bells of mindfulness, breathing, and deep relaxation.",
        "order": 45,
    },
    "jeff-warren": {
        "name": "Jeff Warren",
        "tradition": "Secular / Playful Mindfulness",
        "bio": "Author and meditation teacher known for humor, honesty, and effortless 'Do Nothing' practice.",
        "order": 46,
    },
    "ajahn-sundara": {
        "name": "Ajahn Sundara",
        "tradition": "Thai Forest / Theravada",
        "bio": "Senior Buddhist nun in the Ajahn Chah lineage offering calm, spacious presence and listening.",
        "order": 47,
    },
    "gonzalo-brito": {
        "name": "Gonzalo Brito",
        "tradition": "Mindfulness / Compassion",
        "bio": "Psychologist and meditation teacher who records guided practices on compassion, forgiveness, and attention to the breath.",
        "language": "es",
        "order": 48
    },
    "andrea-castillo": {
        "name": "Andrea Castillo",
        "tradition": "Insight / IMC",
        "bio": "A former musicologist, Castillo teaches Insight meditation in Spanish at the Insight Meditation Center.",
        "language": "es",
        "order": 49
    },
    "enrique-martinez-lozano": {
        "name": "Enrique Martínez Lozano",
        "tradition": "Contemplation / Non-Duality",
        "bio": "Writer and retreat teacher whose exercises explore the difference between what we notice and the awareness that notices it.",
        "language": "es",
        "order": 50
    },
    "guillermo-myro": {
        "name": "Guillermo Myro",
        "tradition": "Mindfulness / MBSR",
        "bio": "Psychologist who leads body scans, seated practice, and loving-kindness exercises at Experiencing Mindfulness.",
        "language": "es",
        "order": 51
    },
    "dharmakirti-zuazquita": {
        "name": "Dharmakirti Zuazquita",
        "tradition": "Breathworks / Compassion",
        "bio": "Mindfulness teacher who writes and voices short practices for respiraVida Breathworks.",
        "language": "es",
        "order": 52
    },
    "mariana-ampudia": {
        "name": "Mariana Ampudia",
        "tradition": "Mindfulness / Listening",
        "bio": "Meditation teacher whose Spanish-language listening practice is part of the UC San Diego Center for Mindfulness audio library.",
        "language": "es",
        "order": 53
    },
    "zayda-vallejo": {
        "name": "Zayda Vallejo",
        "tradition": "Mindfulness / MBSR",
        "bio": "Mindfulness teacher whose Spanish recordings for UC San Diego include body scans, seated meditations, and loving-kindness practice.",
        "language": "es",
        "order": 54
    },
    "david-lorey": {
        "name": "David Lorey",
        "tradition": "Insight / IMC",
        "bio": "Insight Meditation Center teacher who leads retreats in Spanish with Andrea Castillo.",
        "language": "es",
        "order": 55
    },
    "pablo-dors": {
        "name": "Pablo d’Ors",
        "tradition": "Christian Contemplation",
        "bio": "Spanish priest and author of Biografía del silencio. He writes and speaks about listening and the discipline of sitting in silence.",
        "language": "es",
        "order": 56
    },
    "monica-cavalle": {
        "name": "Mónica Cavallé",
        "tradition": "Philosophical Inquiry",
        "bio": "Spanish philosopher who teaches filosofía sapiencial, the practice of examining how our beliefs shape the way we live.",
        "language": "es",
        "order": 57
    },
    "dario-sztajnszrajber": {
        "name": "Darío Sztajnszrajber",
        "tradition": "Philosophy",
        "bio": "Argentine philosophy teacher and presenter of Mentira la verdad on Canal Encuentro. His talks begin with everyday questions about knowledge and choice.",
        "language": "es",
        "order": 58
    },
    "claudio-naranjo": {
        "name": "Claudio Naranjo",
        "tradition": "Contemplation / Psychology",
        "bio": "Chilean psychiatrist and meditation teacher. His foundation preserves recordings of his talks and guided practice.",
        "language": "es",
        "order": 59
    },
    "vicente-simon": {
        "name": "Vicente Simón",
        "tradition": "Mindfulness / Compassion",
        "bio": "Psychiatrist and professor of psychobiology at the University of Valencia. His recorded practices explore attention, thought, and compassion.",
        "language": "es",
        "order": 60
    },
    "javier-garcia-campayo": {
        "name": "Javier García Campayo",
        "tradition": "Secular Mindfulness",
        "bio": "Psychiatrist and director of the mindfulness master’s program at the University of Zaragoza.",
        "language": "es",
        "order": 61
    },
    "gerardo-abboud": {
        "name": "Gerardo Abboud",
        "tradition": "Tibetan Buddhism",
        "bio": "Argentine Buddhist teacher at Khamgar Dongyuling and a Spanish interpreter for the Dalai Lama.",
        "language": "es",
        "order": 62
    },
    "ramiro-calle": {
        "name": "Ramiro Calle",
        "tradition": "Yoga / Meditation",
        "bio": "Yoga teacher and founder of the Shadak center in Madrid. His teaching includes concentration and loving-kindness practice.",
        "language": "es",
        "order": 63
    },
    "miriam-omnyrium": {
        "name": "Miriam (Omnyrium)",
        "tradition": "Yoga Nidra",
        "bio": "Yoga teacher who records Spanish yoga nidra sessions for La Isla del Yoga under the name Omnyrium.",
        "language": "es",
        "order": 64
    },
    "xuan-lan": {
        "name": "Xuan Lan",
        "tradition": "Yoga / Breath",
        "bio": "Yoga teacher and author who teaches breathing, movement, and seated meditation in Spanish.",
        "language": "es",
        "order": 65
    },
    "yolanda-calvo": {
        "name": "Yolanda Calvo",
        "tradition": "Mindfulness",
        "bio": "Psychologist who records brief practices for quiet attention and longer walking meditations outdoors.",
        "language": "es",
        "order": 66
    },
}

SPEAKER_ALIASES = {
    "yongey-mingyur-rinpoche": "mingyur-rinpoche",
    "thich-nhat-hanh-plum-village": "thich-nhat-hanh",
    "ucla-marc": "diana-winston",
    "diana-winston-ucla-marc": "diana-winston",
    "ten-percent-happier": "dan-harris",
    "waking-up": "sam-harris",
}


def slugify(s: str) -> str:
    out = []
    for ch in s.lower():
        if ch.isalnum():
            out.append(ch)
        elif out and out[-1] != "-":
            out.append("-")
    return "".join(out).strip("-") or "speaker"


def normalize_clip(c: dict) -> dict:
    raw_sid = slugify(c.get("speakerId") or c.get("speaker") or "unknown")
    sid = SPEAKER_ALIASES.get(raw_sid, raw_sid)
    meta = SPEAKER_META.get(sid)
    speaker_name = meta["name"] if meta else c.get("speaker", "Unknown").strip()
    tradition = c.get("tradition") or (meta["tradition"] if meta else "Contemplative")

    src_type = c["sourceType"]
    start_sec = int(c.get("startSec") or 0)
    end_sec = int(c["endSec"]) if c.get("endSec") is not None else None
    src_dur = int(c.get("sourceDurationSec") or c.get("durationSec") or 0)
    dur = int(c.get("durationSec") or (end_sec - start_sec if end_sec else src_dur))

    return {
        "id": slugify(c["id"]),
        "title": c["title"].strip(),
        "speaker": speaker_name,
        "speakerId": sid,
        "language": c.get("language", (meta or {}).get("language", "en")),
        "tradition": tradition,
        "practice": c.get("practice", "guided"),
        "moods": list(dict.fromkeys(c.get("moods") or ["presence"])),
        "sourceType": src_type,
        "sourceName": c.get("sourceName", "YouTube" if src_type == "youtube" else "Direct Audio"),
        "sourceUrl": c["sourceUrl"],
        "videoId": c.get("videoId") if src_type == "youtube" else None,
        "audioUrl": c.get("audioUrl") if src_type == "audio" else None,
        "thumbnail": c.get("thumbnail") if src_type == "youtube" else None,
        "durationSec": dur,
        "sourceDurationSec": src_dur or dur,
        "startSec": start_sec,
        "endSec": end_sec,
        "description": c.get("description", "").strip(),
        "guidanceLevel": c.get("guidanceLevel", "guided"),
        "lockScreenReady": src_type == "audio",
        "verifiedAt": c["verifiedAt"],
    }


def build_collections(clips: list[dict]) -> list[dict]:
    return [
        {
            "id": "five-min-resets",
            "kicker": "Quick Sit",
            "title": "5-Minute Resets",
            "subtitle": "Crisp 3–7 min sits between meetings or before work.",
            "filter": {"minDur": 150, "maxDur": 430},
        },
        {
            "id": "en-espanol",
            "kicker": "Spanish",
            "title": "En español",
            "subtitle": "Guided sits, quiet inquiry, and talks in Spanish.",
            "filter": {"language": "es"},
        },
        {
            "id": "wonder-play",
            "kicker": "Watts & Friends",
            "title": "Playful Philosophy & Wonder",
            "subtitle": "Watts, de Mello, Feynman, McKenna, RAW, Campbell, James Low, Ajahn Brahm, Ram Dass, Borges & Zhuangzi.",
            "filter": {"speakerIds": [
                "alan-watts", "anthony-de-mello", "james-low", "ram-dass",
                "terence-mckenna", "ajahn-brahm", "richard-feynman",
                "robert-anton-wilson", "joseph-campbell", "douglas-hofstadter",
                "jorge-luis-borges", "zhuangzi", "duncan-trussell",
            ]},
        },
        {
            "id": "sam-harris-waking-up",
            "kicker": "Direct Path",
            "title": "Sam Harris & Waking Up",
            "subtitle": "Mindfulness, looking for the self, and non-dual pointers.",
            "filter": {"speakerIds": ["sam-harris", "loch-kelly", "henry-shukman", "kelly-boys", "james-low", "joseph-goldstein"]},
        },
        {
            "id": "cogsci-depth",
            "kicker": "Mind & Science",
            "title": "Cognitive Science & Depth",
            "subtitle": "Metzinger, Vervaeke, Burbea, Hofstadter, Feynman & Shinzen Young.",
            "filter": {"speakerIds": ["thomas-metzinger", "john-vervaeke", "rob-burbea", "douglas-hofstadter", "richard-feynman", "shinzen-young", "sam-harris"]},
        },
        {
            "id": "lock-screen-audio",
            "kicker": "iPhone Friendly",
            "title": "Lock-Screen Ready",
            "subtitle": "Direct audio streams that keep playing with screen off & AirPods.",
            "filter": {"lockScreenReady": True},
        },
        {
            "id": "alan-watts-essential",
            "kicker": "Classic",
            "title": "Alan Watts Essentials",
            "subtitle": "Guided listening, Zen humor, and letting go.",
            "filter": {"speakerIds": ["alan-watts"]},
        },
        {
            "id": "sleep-nsdr",
            "kicker": "Evening",
            "title": "Sleep, NSDR & Body Scan",
            "subtitle": "Autonomic downshifts, Huberman NSDR, and wind-down sits.",
            "filter": {"practices": ["sleep-nsdr", "body-scan"]},
        },
        {
            "id": "vipassana-classics",
            "kicker": "Insight",
            "title": "Vipassana & Insight",
            "subtitle": "Burbea, Goldstein, Kornfield, Fronsdal, Salzberg, Brach & Thanissaro.",
            "filter": {"speakerIds": ["rob-burbea", "joseph-goldstein", "jack-kornfield", "gil-fronsdal", "sharon-salzberg", "tara-brach", "thanissaro-bhikkhu"]},
        },
    ]


def main():
    raw_all = []
    for name in ("candidates_wonder.json", "candidates_audio.json", "candidates_youtube.json", "candidates_spanish.json"):
        raw_all.extend(json.loads((DATA / name).read_text()))

    seen_ids = set()
    seen_yt = set()
    seen_au = set()
    clips = []
    for item in raw_all:
        c = normalize_clip(item)
        if c["durationSec"] < 60:
            continue
        if c["sourceType"] == "youtube":
            key = (c["videoId"], c["startSec"], c["endSec"])
            if not c["videoId"] or key in seen_yt:
                continue
            seen_yt.add(key)
        else:
            key = (c["audioUrl"], c["startSec"], c["endSec"])
            if not c["audioUrl"] or key in seen_au:
                continue
            seen_au.add(key)

        cid = c["id"]
        n = 2
        while cid in seen_ids:
            cid = f"{c['id']}-{n}"
            n += 1
        c["id"] = cid
        seen_ids.add(cid)
        clips.append(c)

    # Sort deterministically: featured speakers & guided sits first, then duration
    def sort_key(c):
        sp_ord = SPEAKER_META.get(c["speakerId"], {}).get("order", 99)
        return (0 if c["lockScreenReady"] else 1, sp_ord, c["durationSec"], c["title"].lower())

    clips.sort(key=sort_key)

    # Build speaker directory from speakers present in clips
    present_ids = {}
    for c in clips:
        present_ids[c["speakerId"]] = present_ids.get(c["speakerId"], 0) + 1

    speakers = []
    for sid, cnt in present_ids.items():
        meta = SPEAKER_META.get(sid)
        sample = next(c for c in clips if c["speakerId"] == sid)
        speakers.append({
            "id": sid,
            "language": (meta or {}).get("language", sample["language"]),
            "name": meta["name"] if meta else sample["speaker"],
            "tradition": meta["tradition"] if meta else sample["tradition"],
            "bio": meta["bio"] if meta else f"Contemplative teacher ({sample['tradition']}).",
            "count": cnt,
            "_order": meta["order"] if meta else 99,
        })
    speakers.sort(key=lambda s: (s["_order"], -s["count"], s["name"]))
    for s in speakers:
        s.pop("_order", None)

    out = {
        "meta": {
            "compiledAt": max(c["verifiedAt"] for c in clips),
            "totalClips": len(clips),
            "audioClips": sum(1 for c in clips if c["lockScreenReady"]),
            "youtubeClips": sum(1 for c in clips if c["sourceType"] == "youtube"),
            "totalSpeakers": len(speakers),
        },
        "speakers": speakers,
        "collections": build_collections(clips),
        "clips": clips,
    }

    dest = DATA / "catalog.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {dest}: {out['meta']}")


if __name__ == "__main__":
    main()
