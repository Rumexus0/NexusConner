import { Events } from 'discord.js';
import inviteHandler = require('../handlers/inviteHandler');

export = {
    name: Events.InviteDelete,

    execute(invite: any) {
        try {
            inviteHandler.handleInviteDelete(invite);
        } catch (error) {
            console.error('inviteDelete event hatası:', error);
        }
    }
};
