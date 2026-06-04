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
WEBAPP_URL = os.getenv("MINI_APP_URL", "https://lor-bot2026.vercel.app/")

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Sends a welcome message and an inline button to open the LOR Medical Center Mini App."""
    user = update.effective_user
    username = user.first_name if user else "Hurmatli mijoz"
    
    welcome_text = (
        f"🏥 *LOR Medical Center klinikamizga xush kelibsiz, {username}!*\n\n"
        f"Quloq, burun va tomoq (LOR) kasalliklarini davolash bo'yicha professional tibbiy markazimizga murojaat qilganingizdan xursandmiz.\n\n"
        f"✨ *Mini ilovamizdagi qulayliklar:*\n"
        f"• 📅 Shifokor qabuliga onlayn navbat olish\n"
        f"• 👨‍⚕️ Shifokorlar ish jadvali va ma'lumotlari bilan tanishish\n"
        f"• 💬 Bizning sun'iy intellekt yordamchimiz bilan maslahatlashish\n"
        f"• 🏷️ Xizmatlar va narxlar ro'yxatini ko'rish\n"
        f"• 🎫 QR-kodli chipta orqali tezkor ro'yxatdan o'tish\n\n"
        f"Ilovani ochish uchun quyidagi tugmani bosing 👇"
    )
    
    # Inline keyboard containing the WebApp button
    keyboard = [
        [
            InlineKeyboardButton(
                "🏥 LOR Medical Center-ni ochish",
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
