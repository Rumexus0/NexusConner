import { Events } from 'discord.js';
import inviteHandler = require('../handlers/inviteHandler');

export = {
    name: Events.InviteCreate,

    execute(invite: any) {
        try {
            inviteHandler.handleInviteCreate(invite);
        } catch (error) {
            console.error('inviteCreate event hatası:', error);
        }
    }
};
