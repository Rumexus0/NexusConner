const { Events } = require('discord.js');
const inviteHandler = require('../handlers/inviteHandler');

module.exports = {
    name: Events.InviteDelete,

    execute(invite) {
        try {
            inviteHandler.handleInviteDelete(invite);
        } catch (error) {
            console.error('inviteDelete event hatası:', error);
        }
    }
};
