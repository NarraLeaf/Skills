import {
  Character,
  Condition,
  Dissolve,
  Image,
  Menu,
  Scene,
  Story,
} from "narraleaf-react";

const story = new Story("The Lantern Room");

const narraPortrait = new Image({
  src: "/narra.png",
  position: { xalign: 0.72, yalign: 0.44 },
  zoom: 0.62,
});

const narra = new Character("Narra", {
  color: "#7dd3fc",
  avatar: "/narra.png",
});

const player = story.createPersistent("player", {
  courage: 0,
});

const arrival = new Scene("arrival", {
  background: "/room.png",
});

const library = new Scene("library", {
  background: "/library.png",
});

arrival.action([
  narraPortrait.show({ duration: 500 }),
  narra.say("You made it before the rain."),
  narra.say("The lantern is still warm. Someone expected you."),
  Menu.prompt("What do you do?")
    .choose("Follow the lantern", [
      player.set("courage", (value) => value + 1),
      narra.say("Curiosity suits you."),
      arrival.jumpTo(library, { transition: new Dissolve({ duration: 500 }) }),
    ])
    .choose("Study the painting first", [
      narra.say("A careful choice."),
      arrival.jumpTo(library, { transition: new Dissolve({ duration: 500 }) }),
    ]),
]);

library.action([
  narraPortrait.show({ duration: 400 }),
  narra.say("Every shelf remembers a different ending."),
  Condition.If(player.evaluate("courage", (value) => value > 0), [
    narra.say("The lantern glows a little brighter for you."),
  ]).Else([
    narra.say("The lantern waits for you to decide."),
  ]),
  narra.say("That is where this starter ends. Replace this line with your own story."),
]);

story.entry(arrival);

export { story };
