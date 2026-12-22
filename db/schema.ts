import { sqliteTable, text, integer, primaryKey, unique, foreignKey } from "drizzle-orm/sqlite-core";
export const races = sqliteTable("races", {
  id: text("id").primaryKey(), invite: text("invite").notNull().unique(),
  owner: text("owner").notNull(), name: text("name").notNull(), kind: text("kind").notNull(),
  start: text("start").notNull(), end: text("end").notNull(), target: integer("target").notNull()
});
export const players = sqliteTable("players", {
  race: text("race").notNull().references(() => races.id,{onDelete:"cascade"}),
  player: text("player").notNull(), nickname: text("nickname").notNull(),
  distance: integer("distance").notNull().default(0), finish: integer("finish"),
  updated: integer("updated").notNull(),
  joinedRound: text("joined_round"), continuingFrom: text("continuing_from"), dataThrough: text("data_through")
},t=>[primaryKey({columns:[t.race,t.player]}), unique().on(t.race,t.nickname)]);
// The original players row holds the first round, including pre-series races.
export const raceSeries = sqliteTable("race_series", {
  race: text("race").primaryKey().references(() => races.id,{onDelete:"cascade"}),
  lastDay: text("last_day")
});
export const roundScores = sqliteTable("round_scores", {
  race: text("race").notNull(), roundStart: text("round_start").notNull(), player: text("player").notNull(),
  distance: integer("distance").notNull(), finish: integer("finish"), updated: integer("updated").notNull(), dataThrough: text("data_through")
},t=>[
  primaryKey({columns:[t.race,t.roundStart,t.player]}),
  foreignKey({columns:[t.race,t.player],foreignColumns:[players.race,players.player]}).onDelete("cascade")
]);
export const devices=sqliteTable("devices",{
  id:text("id").primaryKey(), groupId:text("gid").notNull(), token:text("token").unique().notNull(),
  label:text("label").notNull(), updated:integer("updated").notNull()
});
export const snapshots=sqliteTable("snapshots",{
  id:text("id").primaryKey(), payload:text("payload").notNull(), version:integer("version").notNull()
});
export const pairs=sqliteTable("pairs",{
  gid:text("gid").primaryKey(), code:text("code").unique().notNull(), expires:integer("expires").notNull()
});
