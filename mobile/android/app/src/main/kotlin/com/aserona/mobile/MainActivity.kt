package com.aserona.mobile

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val SCANNER_EVENTS_CHANNEL = "com.aserona.mobile/scanner_events"
    private val SCANNER_COMMANDS_CHANNEL = "com.aserona.mobile/scanner_commands"

    private val ZEBRA_SCAN_ACTION = "com.aserona.SCAN_BROADCAST"
    private val HONEYWELL_SCAN_ACTION = "com.honeywell.decode.intent.action.EDIT_DATA"

    private var eventSink: EventChannel.EventSink? = null
    private var scannerReceiver: BroadcastReceiver? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        // EventChannel for streaming scanner intents to Flutter Dart layer
        EventChannel(flutterEngine.dartExecutor.binaryMessenger, SCANNER_EVENTS_CHANNEL)
            .setStreamHandler(object : EventChannel.StreamHandler {
                override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
                    eventSink = events
                    registerScannerReceiver()
                }

                override fun onCancel(arguments: Any?) {
                    unregisterScannerReceiver()
                    eventSink = null
                }
            })

        // MethodChannel for triggering soft scans and profile configuration
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, SCANNER_COMMANDS_CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "configureZebraDataWedge" -> {
                        configureZebraProfile()
                        result.success(true)
                    }
                    "triggerZebraSoftScan" -> {
                        triggerZebraScan()
                        result.success(true)
                    }
                    "triggerHoneywellSoftScan" -> {
                        triggerHoneywellScan()
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun registerScannerReceiver() {
        if (scannerReceiver != null) return

        scannerReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                if (intent == null) return
                val action = intent.action

                val resultMap = HashMap<String, String>()

                if (action == ZEBRA_SCAN_ACTION) {
                    val decodedData = intent.getStringExtra("com.symbol.datawedge.data_string") ?: ""
                    val labelType = intent.getStringExtra("com.symbol.datawedge.label_type") ?: "UNKNOWN"
                    resultMap["data"] = decodedData
                    resultMap["symbology"] = labelType
                    resultMap["source"] = "zebra"
                    eventSink?.success(resultMap)
                } else if (action == HONEYWELL_SCAN_ACTION) {
                    val decodedData = intent.getStringExtra("data") ?: ""
                    val symbology = intent.getStringExtra("symbology") ?: "HONEYWELL"
                    resultMap["data"] = decodedData
                    resultMap["symbology"] = symbology
                    resultMap["source"] = "honeywell"
                    eventSink?.success(resultMap)
                }
            }
        }

        val filter = IntentFilter().apply {
            addAction(ZEBRA_SCAN_ACTION)
            addAction(HONEYWELL_SCAN_ACTION)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(scannerReceiver, filter, Context.RECEIVER_EXPORTED)
        } else {
            registerReceiver(scannerReceiver, filter)
        }
    }

    private fun unregisterScannerReceiver() {
        scannerReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {}
            scannerReceiver = null
        }
    }

    private fun configureZebraProfile() {
        val profileIntent = Intent().apply {
            action = "com.symbol.datawedge.api.ACTION"
            putExtra("com.symbol.datawedge.api.CREATE_PROFILE", "AseronaHealthcare")
        }
        sendBroadcast(profileIntent)

        // Configure profile to send broadcast intents to our application package
        val profileConfig = Bundle().apply {
            putString("PROFILE_NAME", "AseronaHealthcare")
            putString("PROFILE_ENABLED", "true")
            putString("CONFIG_MODE", "UPDATE")

            val appConfig = Bundle().apply {
                putString("PACKAGE_NAME", packageName)
                putStringArray("ACTIVITY_LIST", arrayOf("*"))
            }
            putParcelableArray("APP_LIST", arrayOf(appConfig))

            val intentConfig = Bundle().apply {
                putString("PLUGIN_NAME", "INTENT")
                putString("RESET_CONFIG", "true")
                val intentProps = Bundle().apply {
                    putString("intent_output_enabled", "true")
                    putString("intent_action", ZEBRA_SCAN_ACTION)
                    putInt("intent_delivery", 2) // Broadcast Intent
                }
                putBundle("PARAM_LIST", intentProps)
            }
            putBundle("PLUGIN_CONFIG", intentConfig)
        }

        val setConfigIntent = Intent().apply {
            action = "com.symbol.datawedge.api.ACTION"
            putExtra("com.symbol.datawedge.api.SET_CONFIG", profileConfig)
        }
        sendBroadcast(setConfigIntent)
    }

    private fun triggerZebraScan() {
        val triggerIntent = Intent().apply {
            action = "com.symbol.datawedge.api.ACTION"
            putExtra("com.symbol.datawedge.api.SOFT_SCAN_TRIGGER", "START_SCANNING")
        }
        sendBroadcast(triggerIntent)
    }

    private fun triggerHoneywellScan() {
        val triggerIntent = Intent().apply {
            action = "com.honeywell.decode.intent.action.TRIGGER"
        }
        sendBroadcast(triggerIntent)
    }

    override fun onDestroy() {
        unregisterScannerReceiver()
        super.onDestroy()
    }
}
