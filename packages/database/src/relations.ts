import { relations } from 'drizzle-orm'
import {
  invitations,
  matches,
  matchParticipants,
  notificationOutbox,
  notifications,
  paymentAccounts,
  paymentAllocations,
  paymentHistory,
  paymentReceipts,
  payments,
  players,
  pushSubscriptions,
  teamMembers,
  teams,
  teamSettings,
  users,
} from './schema'

export const usersRelations = relations(users, ({ one, many }) => ({
  player: one(players),
  notifications: many(notifications),
  pushSubscriptions: many(pushSubscriptions),
}))

export const playersRelations = relations(players, ({ one, many }) => ({
  user: one(users, { fields: [players.userId], references: [users.id] }),
  memberships: many(teamMembers),
  participations: many(matchParticipants, { relationName: 'participant' }),
  invitedGuests: many(matchParticipants, { relationName: 'inviter' }),
  payments: many(payments, { relationName: 'payer' }),
}))

export const teamsRelations = relations(teams, ({ one, many }) => ({
  settings: one(teamSettings),
  members: many(teamMembers),
  matches: many(matches),
  paymentAccounts: many(paymentAccounts),
}))

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  team: one(teams, { fields: [teamMembers.teamId], references: [teams.id] }),
  player: one(players, { fields: [teamMembers.playerId], references: [players.id] }),
}))

export const teamSettingsRelations = relations(teamSettings, ({ one }) => ({
  team: one(teams, { fields: [teamSettings.teamId], references: [teams.id] }),
}))

export const paymentAccountsRelations = relations(paymentAccounts, ({ one, many }) => ({
  team: one(teams, { fields: [paymentAccounts.teamId], references: [teams.id] }),
  player: one(players, { fields: [paymentAccounts.playerId], references: [players.id] }),
  payments: many(payments),
}))

export const matchesRelations = relations(matches, ({ one, many }) => ({
  team: one(teams, { fields: [matches.teamId], references: [teams.id] }),
  organizer: one(players, { fields: [matches.organizerId], references: [players.id] }),
  paymentAccount: one(paymentAccounts, {
    fields: [matches.paymentAccountId],
    references: [paymentAccounts.id],
  }),
  participants: many(matchParticipants),
  invitations: many(invitations),
  payments: many(payments),
}))

export const matchParticipantsRelations = relations(matchParticipants, ({ one, many }) => ({
  match: one(matches, { fields: [matchParticipants.matchId], references: [matches.id] }),
  player: one(players, {
    fields: [matchParticipants.playerId],
    references: [players.id],
    relationName: 'participant',
  }),
  invitedBy: one(players, {
    fields: [matchParticipants.invitedById],
    references: [players.id],
    relationName: 'inviter',
  }),
  allocations: many(paymentAllocations),
}))

export const invitationsRelations = relations(invitations, ({ one }) => ({
  match: one(matches, { fields: [invitations.matchId], references: [matches.id] }),
  createdBy: one(players, { fields: [invitations.createdById], references: [players.id] }),
}))

export const paymentsRelations = relations(payments, ({ one, many }) => ({
  match: one(matches, { fields: [payments.matchId], references: [matches.id] }),
  payer: one(players, {
    fields: [payments.payerId],
    references: [players.id],
    relationName: 'payer',
  }),
  confirmedBy: one(players, {
    fields: [payments.confirmedById],
    references: [players.id],
    relationName: 'confirmer',
  }),
  paymentAccount: one(paymentAccounts, {
    fields: [payments.paymentAccountId],
    references: [paymentAccounts.id],
  }),
  allocations: many(paymentAllocations),
  receipts: many(paymentReceipts),
  history: many(paymentHistory),
}))

export const paymentAllocationsRelations = relations(paymentAllocations, ({ one }) => ({
  payment: one(payments, {
    fields: [paymentAllocations.paymentId],
    references: [payments.id],
  }),
  participant: one(matchParticipants, {
    fields: [paymentAllocations.participantId],
    references: [matchParticipants.id],
  }),
}))

export const paymentReceiptsRelations = relations(paymentReceipts, ({ one }) => ({
  payment: one(payments, { fields: [paymentReceipts.paymentId], references: [payments.id] }),
  uploadedBy: one(players, { fields: [paymentReceipts.uploadedById], references: [players.id] }),
}))

export const paymentHistoryRelations = relations(paymentHistory, ({ one }) => ({
  payment: one(payments, { fields: [paymentHistory.paymentId], references: [payments.id] }),
  actor: one(players, { fields: [paymentHistory.actorId], references: [players.id] }),
}))

export const notificationsRelations = relations(notifications, ({ one, many }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
  deliveries: many(notificationOutbox),
}))

export const notificationOutboxRelations = relations(notificationOutbox, ({ one }) => ({
  notification: one(notifications, {
    fields: [notificationOutbox.notificationId],
    references: [notifications.id],
  }),
}))

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(users, { fields: [pushSubscriptions.userId], references: [users.id] }),
}))
