/**
 * MAIN SCRIPT - Инициализация и управление потоком игры
 * 
 * Этот файл:
 * 1. Инициализирует компоненты при загрузке
 * 2. Управляет основным потоком игры
 * 3. Содержит function callbacks для HTML элементов
 * 
 * Архитектура:
 * - config.js: конфигурация игры
 * - roles.js: логика ролей
 * - game-engine.js: основная игровая логика
 * - ui-manager.js: управление интерфейсом
 * - script.js (этот файл): инициализация и интеграция
 */

// ========== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ СОВМЕСТИМОСТИ ==========

// Для совместимости со старым HTML
window.selId = null;
window.msgCallback = null;
window.noExileMessage = '';
window.roleAssignmentOrder = [];
window.ps = window.ps || [];

// ps - это ссылка на players из gameEngine (будет доступна после инициализации)
// Используется в HTML: ps.length, ps[i].n и т.д.

// ========== ИНИЦИАЛИЗАЦИЯ ==========

window.onload = () => {
    if (!window.gameEngine && typeof GameEngine !== 'undefined') {
        window.gameEngine = new GameEngine();
    }

    if (!window.gameEngine) {
        console.error('GameEngine not initialized');
        return;
    }

    window.gameEngine.reset();

    // По умолчанию сразу создаем минимальный состав из 4 игроков.
    if (window.gameEngine.players.length === 0) {
        for (let i = 0; i < 4; i++) {
            window.gameEngine.addPlayer('');
        }
    }
    // Создаем ссылку ps на players gameEngine
    window.ps = window.gameEngine.players;

    if (window.UIManager) {
        window.UIManager.showScreen(1);
    }
};

// ========== СОВМЕСТИМОСТЬ СО СТАРЫМ HTML ==========
// Эти функции поддерживают старый HTML, но используют новый движок

/**
 * Добавить игрока (старое имя функции для HTML)
 */
function addP() {
    if (!window.gameEngine && typeof GameEngine !== 'undefined') {
        window.gameEngine = new GameEngine();
    }

    gameEngine.addPlayer();
    window.ps = gameEngine.players;
    UIManager.renderPlayerSetup();
    UIManager.updateHeader(1);
}

/**
 * Удалить игрока (старое имя функции для HTML)
 */
function delP(index) {
    gameEngine.removePlayer(index);
    window.ps = gameEngine.players;
    UIManager.renderPlayerSetup();
    UIManager.updateHeader(1);
}

/**
 * Перейти на экран (старое имя функции для HTML)
 */
function go(screenNum) {
    UIManager.showScreen(screenNum);
}

function toggleGuide() {
    UIManager.toggleGuide();
}

function switchGuideTab(tabName) {
    UIManager.switchGuideTab(tabName);
}

/**
 * Проверить конфигурацию ролей и начать распределение (старое имя)
 */
function checkR() {
    console.log('Starting role check with:', {
        playersCount: gameEngine.players.length,
        roleConfig: gameEngine.roleConfig
    });
    if (!gameEngine.isRoleConfigValid()) {
        alert("Проверь состав ролей: нужна хотя бы 1 Мафия и 1 Мирный, Босс мафии только один, а Любовница доступна только при наличии Детектива. ⚰️");
        return;
    }

    const configuredRoles = Object.keys(gameEngine.roleConfig)
        .filter(role => (gameEngine.roleConfig[role] || 0) > 0);

    const orderedNightRoles = GAME_CONFIG.NIGHT_ROLE_ORDER.filter(role => configuredRoles.includes(role));
    const remainingRoles = configuredRoles.filter(
        role => role !== 'Lucky' && !orderedNightRoles.includes(role)
    );
    const luckyLast = configuredRoles.includes('Lucky') ? ['Lucky'] : [];

    window.roleAssignmentOrder = [...orderedNightRoles, ...remainingRoles, ...luckyLast];

    gameEngine.activeNightRoles = ConfigUtils.getActiveNightRoles(gameEngine.roleConfig);
    gameEngine.currentNightRoleIndex = 0;
    gameEngine.players.forEach((p, idx) => {
        if (!p.name || !String(p.name).trim()) {
            p.name = `Игрок ${idx + 1}`;
        }
        p.role = 'Citizen';
        p.isEliminated = false;
        p.voteCount = 0;
    });

    const firstRole = window.roleAssignmentOrder[0];
    if (!firstRole) {
        alert('Не выбрано ни одной специальной роли.');
        return;
    }
    const roleInfo = ConfigUtils.getRoleInfo(firstRole);
    const type = roleInfo.temperament;
    const msg = ConfigUtils.getRandomPhrase('nightStart', null, {
        role: '<b>' + roleInfo.displayName + '</b>',
        roleType: type
    });

    UIManager.showMessage("Время знакомиться 🌙", msg, () => UIManager.showScreen(3));
}

/**
 * Установить роль игроку (старое имя)
 */
function setRole(playerIdx, roleName) {
    const player = gameEngine.players[playerIdx];
    const requiredCount = gameEngine.roleConfig[roleName];
    const currentCount = gameEngine.players.filter(p => p.role === roleName).length;

    if (player.role === roleName) {
        player.role = 'Citizen';
    } else if (player.role === 'Citizen') {
        if (currentCount < requiredCount) {
            if (requiredCount === 1) {
                gameEngine.players.forEach(p => {
                    if (p.role === roleName) p.role = 'Citizen';
                });
            }
            player.role = roleName;
        }
    }

    UIManager.renderRoleDistribution();
}

/**
 * Подтвердить распределение роли (старое имя)
 */
function nextRS() {
    const currentRole = window.roleAssignmentOrder[gameEngine.currentNightRoleIndex];
    if (!currentRole) return;

    const count = gameEngine.players.filter(p => p.role === currentRole).length;
    const required = gameEngine.roleConfig[currentRole];

    if (count !== required) {
        alert(`Назначь всех ${ConfigUtils.getRoleInfo(currentRole).displayName}. Никто не должен остаться без судьбы!`);
        return;
    }

    gameEngine.currentNightRoleIndex++;

    if (gameEngine.currentNightRoleIndex >= window.roleAssignmentOrder.length) {
        UIManager.showMessage(
            "Протокол заполнен ✅",
            "Карты розданы. Пусть город встретит свой первый рассвет.",
            () => startFirstDay()
        );
    } else {
        const nextRole = window.roleAssignmentOrder[gameEngine.currentNightRoleIndex];
        const roleInfo = ConfigUtils.getRoleInfo(nextRole);
        const msg = ConfigUtils.getRandomPhrase('nightStart', null, {
            role: '<b>' + roleInfo.displayName + '</b>',
            roleType: roleInfo.temperament
        });

        UIManager.showMessage(
            `${ConfigUtils.getRoleInfo(currentRole).displayName} засыпает 💤`,
            msg,
            () => UIManager.renderRoleDistribution()
        );
    }
}

/**
 * Кликнуть на игрока (выбрать для ночного действия)
 */
function clickP(i) {
    window.selId = (window.selId === i) ? null : i;
    UIManager.renderGameScreen();
}

/**
 * Проголосовать в дневной фазе
 */
function vote(playerIdx, direction) {
    gameEngine.vote(playerIdx, direction);
    UIManager.renderGameScreen();
}

/**
 * Начать первый день
 */
function startFirstDay() {
    gameEngine.startFirstDay();
    UIManager.showScreen(4);
}

/**
 * Начать ночь
 */
function startNight() {
    const result = gameEngine.startNight();
    const firstRole = result.currentRole;
    
    if (firstRole) {
        const roleInfo = ConfigUtils.getRoleInfo(firstRole);
        const msg = ConfigUtils.getRandomPhrase('nightStart', null, {
            role: '<b>' + roleInfo.displayName + '</b>',
            roleType: roleInfo.temperament
        });

        UIManager.showMessage(
            `Ночь ${gameEngine.currentNight} 🌙`,
            msg,
            () => UIManager.renderGameScreen()
        );
    }
}

/**
 * Основной обработчик действий (ночных и дневных)
 * Это основная функция, которая вызывается из HTML
 */
function doAction(targetId) {
    // Если это дневная фаза
    if (gameEngine.isDay) {
        // Дневное голосование
        const tV = Object.values(gameEngine.dayVotes).reduce((a, b) => a + b, 0);
        
        if (tV === 0 && gameEngine.tiedPlayers.length === 0) {
            // Пропустить, если никто не голосовал
            if (confirm("Никто не набрал голосов. Оставим их в живых до завтра?")) {
                UIManager.showMessage("День окончен", "Палач уходит ни с чем.", () => startNight());
            }
            return;
        }

        // Провести голосование
        const result = gameEngine.castVote();

        if (result.phase === 'WIN') {
            UIManager.showMessage("Финал 🏆", result.message, () => UIManager.showScreen(5));
        } else if (result.phase === 'EXILE') {
            const victimIdx = result.exiled;
            UIManager.showMessage(
                "Итоги дня",
                result.message,
                () => {
                    const winCheck = gameEngine.checkWinCondition();
                    if (winCheck) {
                        UIManager.showMessage("Финал 🏆", winCheck.message, () => UIManager.showScreen(5));
                    } else {
                        startNight();
                    }
                }
            );
        } else if (result.phase === 'FIRST_TIE') {
            gameEngine.tiedPlayers = result.tiedPlayers;
            UIManager.showMessage("Ничья!", result.message, () => UIManager.renderGameScreen());
        } else if (result.phase === 'SECOND_TIE') {
            UIManager.showMessage("Ничья", result.message, () => startNight());
        } else if (result.phase === 'NO_EXILE') {
            UIManager.showNoExileConfirmation(result.message);
        }
    } else {
        // Ночное действие
        const currentRole = gameEngine.getCurrentNightRole();
        const currentRoleInfo = ConfigUtils.getRoleInfo(currentRole);
        
        if (targetId === null) {
            // Пропустить
            const skipMsg = ConfigUtils.getRandomPhrase('confirmSkip', null, {
                role: currentRoleInfo.displayName
            });

            if (!confirm(skipMsg)) return;

            gameEngine.skipNightAction();
            window.selId = null;
        } else {
            // Выбрать цель
            const result = gameEngine.submitNightAction(targetId);
            window.selId = null;
            
            if (!result) return;
            
            if (result.error) {
                alert(result.error);
                return;
            }
            
            if (result.phase === 'END_NIGHT') {
                UIManager.showMessage(
                    `${currentRoleInfo.displayName} засыпает 💤`,
                    "Кровавая жатва окончена. Город просыпается...",
                    () => UIManager.endNightPhase()
                );
                return;
            } else if (result.currentRole) {
                const nextRole = result.currentRole;
                const nextRoleInfo = ConfigUtils.getRoleInfo(nextRole);
                
                UIManager.showMessage(
                    `${currentRoleInfo.displayName} засыпает 💤`,
                    ConfigUtils.getRandomPhrase('nightStart', null, {
                        role: '<b>' + nextRoleInfo.displayName + '</b>',
                        roleType: nextRoleInfo.temperament
                    }),
                    () => UIManager.renderGameScreen()
                );
            }
        }

        UIManager.renderGameScreen();
    }
}

// ========== ОБЩИЕ УПРАВЛЕНИЯ ==========

/**
 * Переключить видимость лога
 */
function toggleLog() {
    UIManager.toggleLog();
}

/**
 * Подтвердить сброс игры
 */
function confirmReset() {
    if (confirm("Замести следы и начать заново? 🧹")) {
        location.reload();
    }
}

/**
 * Закрыть модальное сообщение
 */
function closeMsg() {
    UIManager.closeMessage();
}

/**
 * Подтвердить переход к ночи после дня без изгнания
 */
function confirmNoExileToNight() {
    startNight();
}

// ========== ОТЛАДКА ==========

/**
 * Вывести состояние игры в консоль
 */
function debugGameState() {
    console.log('🎮 Game State:', gameEngine.getGameState());
    console.log('📋 Game Log:', gameEngine.getLog());
}

// Явно экспортируем callbacks для inline-onclick в HTML.
window.addP = addP;
window.delP = delP;
window.go = go;
window.checkR = checkR;
window.setRole = setRole;
window.nextRS = nextRS;
window.clickP = clickP;
window.vote = vote;
window.startFirstDay = startFirstDay;
window.startNight = startNight;
window.doAction = doAction;
window.toggleLog = toggleLog;
window.confirmReset = confirmReset;
window.closeMsg = closeMsg;
window.confirmNoExileToNight = confirmNoExileToNight;

