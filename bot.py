import os
import asyncio
import logging
import threading
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from telegram.ext import Application, CommandHandler, ContextTypes

logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s", level=logging.INFO
)
logger = logging.getLogger(__name__)

# Default demo bot token and local server URL (can be customized via Env Vars)
BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "8941322456:AAFBhjD40_BLhiJJah89OLOkAniH1UepZwA")
WEBAPP_URL = os.getenv("MINI_APP_URL", "http://127.0.0.1:8000/")

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Sends a welcome message and an inline button to open the LOR Medical Center Mini App."""
    user = update.effective_user
    username = user.first_name if user else "Valued Patient"
    
    welcome_text = (
        f"🏥 *Welcome to LOR Medical Center, {username}!*\n\n"
        f"Your premier clinical destination for advanced Ear, Nose, and Throat (ENT) medical healthcare.\n\n"
        f"✨ *Key Features inside our Mini App:*\n"
        f"• 📅 Book appointments online in real-time\n"
        f"• 👨‍⚕️ View comprehensive doctor schedules and bios\n"
        f"• 💬 Chat with our AI Medical Assistant immediately\n"
        f"• 🏷️ Browse our complete prices and service directories\n"
        f"• 🎫 View booking dynamic QR codes and check-in\n\n"
        f"Please click the button below to launch the Mini App!"
    )
    
    # Inline keyboard containing the WebApp button
    keyboard = [
        [
            InlineKeyboardButton(
                "🏥 Open LOR Medical Center",
                web_app=WebAppInfo(url=WEBAPP_URL)
            )
        ]
    ]
    reply_markup = InlineKeyboardMarkup(keyboard)
    
    await update.message.reply_text(
        text=welcome_text,
        reply_markup=reply_markup,
        parse_mode="Markdown"
    )

def start_bot_thread():
    """Launches the Telegram Bot in a non-blocking background thread."""
    if not BOT_TOKEN:
        logger.warning("TELEGRAM_BOT_TOKEN env variable is missing! The Telegram Bot will not run in the background. To enable, configure your bot token.")
        return
        
    def run_bot():
        # Setup async event loop for background thread
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        
        try:
            logger.info("Initializing background Telegram Bot using python-telegram-bot...")
            application = Application.builder().token(BOT_TOKEN).build()
            application.add_handler(CommandHandler("start", start))
            
            logger.info("Telegram Bot is running! Listening for commands...")
            # Run polling synchronously in this thread's loop
            loop.run_until_complete(application.run_polling(close_loop=False, allowed_updates=Update.ALL_TYPES))
        except Exception as e:
            logger.error(f"Error starting background Telegram Bot: {e}")
        finally:
            loop.close()

    thread = threading.Thread(target=run_bot, daemon=True)
    thread.start()
    return thread
