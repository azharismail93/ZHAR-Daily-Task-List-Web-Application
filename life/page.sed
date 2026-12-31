# Turns web/index.html into the personal edition's page.
s|<title>.*</title>|<title>My days</title>|
s|content="A simple daily to-do list for work[^"]*"|content="A friendly to-do list for everyday life."|
s|name="theme-color" content="[^"]*"|name="theme-color" content="#e1f3f0"|
s|apple-mobile-web-app-title" content="Tasks"|apple-mobile-web-app-title" content="My days"|
s|<h1>Daily work tasks</h1>|<h1>My days</h1>|
s|60"><span>Tasks</span>|60"><span>My days</span>|
s|family=Inter+Tight:wght@300;500&family=Inter:wght@400;500;600|family=Fredoka:wght@400;500\&family=Figtree:wght@400;500;600|
s|<h2 id="htitle">Dashboard</h2>|<h2 id="htitle">Look back</h2>|
s|type="button">Dashboard</button>|type="button">Look back</button><button id="nameb" type="button">Your name</button>|
s|placeholder="Add a task"|placeholder="What’s next?"|
s|<h2>Tasks</h2>|<h2>Your list</h2>|
s|<b>Nothing planned yet</b>Type a task, or tap the microphone and say it.|<b>A clear day</b>Add something you’d like to do, or tap the microphone and say it.|
s|^<h1 id="date">Today</h1>$|<div id="sky"><p id="hello"></p><h1 id="date">Today</h1>|
s|^<div class="bar">.*|<div class="scene" aria-hidden="true"><i class="sun"></i><svg viewBox="0 0 400 90" preserveAspectRatio="none"><path class="far" d="M0 46C70 8 130 14 200 40s140 22 200-10v60H0z"/><path class="near" d="M0 66c80-30 150-20 220 0s120 12 180-8v32H0z"/></svg></div></div><div class="bar" hidden><i id="fill"></i></div>|
/^<main>$/i\
<dialog id="namebox" class="box2" aria-labelledby="ntitle"><div class="head"><h2 id="ntitle">What should I call you?</h2><button id="nameclose" type="button">Close</button></div>\
<form id="nform"><label>Your first name<input id="nname" maxlength="40" autocomplete="given-name"></label><button class="main">Save</button></form>\
<p id="nmsg" class="note" role="alert" hidden></p><p>It’s only used to greet you. Leave it empty to remove it.</p></dialog>
s|^</head>$|<link rel="stylesheet" href="life.css">\n</head>|
s|^<script src="app.js"></script>$|<script src="app.js"></script>\n<script src="life.js"></script>|
