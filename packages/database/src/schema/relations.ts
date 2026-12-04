import { relations } from 'drizzle-orm';
import { roles, users } from './core';
import { customerAddresses, customerPhones, customers, priceTables } from './crm';
import { finishingServices, machines, materials, productTemplates } from './engineering';
import { artworkFiles } from './production';
import { waConversations, waMediaAttachments, waMessages } from './whatsapp';

export const rolesRelations = relations(roles, ({ many }) => ({
	users: many(users),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
	role: one(roles, {
		fields: [users.roleId],
		references: [roles.id],
	}),
	assignedCustomers: many(customers),
	assignedConversations: many(waConversations),
	sentMessages: many(waMessages),
	uploadedArtworkFiles: many(artworkFiles),
}));

export const priceTablesRelations = relations(priceTables, ({ many }) => ({
	customers: many(customers),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
	priceTable: one(priceTables, {
		fields: [customers.priceTableId],
		references: [priceTables.id],
	}),
	assignedUser: one(users, {
		fields: [customers.assignedUserId],
		references: [users.id],
	}),
	phones: many(customerPhones),
	addresses: many(customerAddresses),
	waConversations: many(waConversations),
}));

export const customerPhonesRelations = relations(customerPhones, ({ one }) => ({
	customer: one(customers, {
		fields: [customerPhones.customerId],
		references: [customers.id],
	}),
}));

export const customerAddressesRelations = relations(customerAddresses, ({ one }) => ({
	customer: one(customers, {
		fields: [customerAddresses.customerId],
		references: [customers.id],
	}),
}));

export const finishingServicesRelations = relations(finishingServices, ({ one }) => ({
	machine: one(machines, {
		fields: [finishingServices.machineId],
		references: [machines.id],
	}),
}));

export const productTemplatesRelations = relations(productTemplates, ({ one }) => ({
	defaultMachine: one(machines, {
		fields: [productTemplates.defaultMachineId],
		references: [machines.id],
	}),
	defaultMaterial: one(materials, {
		fields: [productTemplates.defaultMaterialId],
		references: [materials.id],
	}),
}));

export const machinesRelations = relations(machines, ({ many }) => ({
	finishingServices: many(finishingServices),
	productTemplates: many(productTemplates),
}));

export const materialsRelations = relations(materials, ({ many }) => ({
	productTemplates: many(productTemplates),
}));

export const waConversationsRelations = relations(waConversations, ({ one, many }) => ({
	customer: one(customers, {
		fields: [waConversations.customerId],
		references: [customers.id],
	}),
	assignedUser: one(users, {
		fields: [waConversations.assignedUserId],
		references: [users.id],
	}),
	messages: many(waMessages),
}));

export const waMessagesRelations = relations(waMessages, ({ one, many }) => ({
	conversation: one(waConversations, {
		fields: [waMessages.conversationId],
		references: [waConversations.id],
	}),
	user: one(users, {
		fields: [waMessages.userId],
		references: [users.id],
	}),
	attachments: many(waMediaAttachments),
}));

export const waMediaAttachmentsRelations = relations(waMediaAttachments, ({ one }) => ({
	message: one(waMessages, {
		fields: [waMediaAttachments.messageId],
		references: [waMessages.id],
	}),
	linkedArtworkFile: one(artworkFiles, {
		fields: [waMediaAttachments.linkedArtworkFileId],
		references: [artworkFiles.id],
	}),
}));

export const artworkFilesRelations = relations(artworkFiles, ({ one, many }) => ({
	uploadedByUser: one(users, {
		fields: [artworkFiles.uploadedByUserId],
		references: [users.id],
	}),
	mediaAttachments: many(waMediaAttachments),
}));
