import os
import discord
from discord.ext import commands

# ---- Config from environment variables (set these on Railway) ----
TOKEN = os.getenv("DISCORD_TOKEN")
GUILD_ID = int(os.getenv("GUILD_ID", "0"))
VERIFIED_ROLE_ID = int(os.getenv("VERIFIED_ROLE_ID", "0"))
VERIFY_CHANNEL_ID = int(os.getenv("VERIFY_CHANNEL_ID", "0"))  # channel to post the button in

intents = discord.Intents.default()
intents.members = True  # needed to assign roles

bot = commands.Bot(command_prefix="!", intents=intents)


class VerifyView(discord.ui.View):
    def __init__(self):
        super().__init__(timeout=None)  # persistent view, survives restarts

    @discord.ui.button(
        label="Verify",
        style=discord.ButtonStyle.green,
        custom_id="verify_button",  # fixed custom_id required for persistence
    )
    async def verify(self, interaction: discord.Interaction, button: discord.ui.Button):
        role = interaction.guild.get_role(VERIFIED_ROLE_ID)

        if role is None:
            await interaction.response.send_message(
                "Verification role isn't set up correctly. Please contact a mod.",
                ephemeral=True,
            )
            return

        if role in interaction.user.roles:
            await interaction.response.send_message(
                "You're already verified!", ephemeral=True
            )
            return

        try:
            await interaction.user.add_roles(role, reason="Passed verification")
            await interaction.response.send_message(
                "You're verified! Welcome to the server.", ephemeral=True
            )
        except discord.Forbidden:
            await interaction.response.send_message(
                "I don't have permission to give you that role. Please contact a mod.",
                ephemeral=True,
            )


@bot.event
async def on_ready():
    # Register the persistent view so the button keeps working after restarts
    bot.add_view(VerifyView())
    print(f"Logged in as {bot.user} (ID: {bot.user.id})")


@bot.command(name="setup_verify")
@commands.has_permissions(administrator=True)
async def setup_verify(ctx: commands.Context):
    """Admin-only command: posts the verification embed + button in this channel."""
    embed = discord.Embed(
        title="Verification",
        description="Click the button below to verify and get access to the server.",
        color=discord.Color.green(),
    )
    await ctx.send(embed=embed, view=VerifyView())


if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("DISCORD_TOKEN environment variable is not set.")
    bot.run(TOKEN)
