const { Events } = require('discord.js');
const inviteHandler = require('../handlers/inviteHandler');

module.exports = {
    name: Events.InviteCreate,

    execute(invite) {
        try {
            inviteHandler.handleInviteCreate(invite);
        } catch (error) {
            console.error('inviteCreate event hatası:', error);
        }
    }
};
