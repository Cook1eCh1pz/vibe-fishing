"""Writes the "Touch Bass Sync" Apple Shortcut: today's and last week's steps, active calories and exercise
minutes, copied to the clipboard as text the game can read. Standard library only.
Usage: python3 build.py out.shortcut"""
import plistlib
import sys

DAYS = 7
# (tag in the copied text, HealthKit name as Shortcuts spells it, unit)
METRICS = [("S", "Steps", "count"), ("K", "Active Calories", "kcal"), ("M", "Exercise Minutes", "min")]
OBJ = "\ufffc"


def uid(i):
    return f"7B455500-0000-4000-8000-{i:012d}"


def find(i, kind, unit):
    row = lambda prop, op, values: {"Bounded": True, "Operator": op, "Property": prop, "Removable": False, "Values": values}
    return {
        "WFWorkflowActionIdentifier": "is.workflow.actions.filter.health.quantity",
        "WFWorkflowActionParameters": {
            "UUID": uid(i),
            "CustomOutputName": kind,
            "WFContentItemFilter": {
                "WFSerializationType": "WFContentPredicateTableTemplate",
                "Value": {
                    "WFActionParameterFilterPrefix": 1,
                    "WFContentPredicateBoundedDate": False,
                    "WFActionParameterFilterTemplates": [
                        row("Type", 4, {"Enumeration": {"Value": kind, "WFSerializationType": "WFStringSubstitutableState"}}),
                        row("Start Date", 1001, {"Number": DAYS, "Unit": 16}),
                    ],
                },
            },
            "WFHKSampleFilteringGroupBy": "Day",
            "WFHKSampleFilteringUnit": unit,
        },
    }


def text(i):
    out, at = "TOUCHBASS1", {}
    for n, (tag, kind, _) in enumerate(METRICS):
        for suffix, extra in (("", [{"Type": "WFPropertyVariableAggrandizement", "PropertyName": "Value"}]),
                              ("D", [{"Type": "WFPropertyVariableAggrandizement", "PropertyName": "Start Date"},
                                     {"Type": "WFDateFormatVariableAggrandizement", "WFDateFormatStyle": "Custom", "WFDateFormat": "yyyy-MM-dd"}])):
            out += f"\n{tag}{suffix}:"
            at[f"{{{len(out)}, 1}}"] = {"Type": "ActionOutput", "OutputName": kind, "OutputUUID": uid(n + 1), "Aggrandizements": extra}
            out += OBJ
    return {
        "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
        "WFWorkflowActionParameters": {"UUID": uid(i), "WFTextActionText": {"WFSerializationType": "WFTextTokenString", "Value": {"string": out + "\nEND", "attachmentsByRange": at}}},
    }


def workflow():
    actions = [find(n + 1, kind, unit) for n, (_, kind, unit) in enumerate(METRICS)]
    actions.append(text(9))
    actions.append({
        "WFWorkflowActionIdentifier": "is.workflow.actions.setclipboard",
        "WFWorkflowActionParameters": {"WFInput": {"WFSerializationType": "WFTextTokenAttachment", "Value": {"Type": "ActionOutput", "OutputName": "Text", "OutputUUID": uid(9)}}},
    })
    actions.append({
        "WFWorkflowActionIdentifier": "is.workflow.actions.notification",
        "WFWorkflowActionParameters": {"WFNotificationActionTitle": "Workout copied", "WFNotificationActionBody": "Go back to Touch Bass and tap Claim.", "WFNotificationActionSound": True},
    })
    return {
        "WFWorkflowMinimumClientVersion": 900, "WFWorkflowMinimumClientVersionString": "900", "WFWorkflowClientVersion": "2605.0.5",
        "WFWorkflowIcon": {"WFWorkflowIconStartColor": 463140863, "WFWorkflowIconGlyphNumber": 59771},
        "WFWorkflowInputContentItemClasses": [], "WFWorkflowOutputContentItemClasses": [], "WFWorkflowImportQuestions": [],
        "WFWorkflowTypes": [], "WFWorkflowHasOutputFallback": False, "WFWorkflowHasShortcutInputVariables": False,
        "WFWorkflowActions": actions,
    }


if __name__ == "__main__":
    with open(sys.argv[1], "wb") as f:
        plistlib.dump(workflow(), f, fmt=plistlib.FMT_BINARY)
